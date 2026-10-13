# Design

## Context

Ver `proposal.md` (Why). Es el primer módulo de convocatorias y la base de `convocatorias/busqueda`, `postulaciones` y `moderacion`. Respeta las convenciones de `openspec/config.yaml` (hexagonal, código en inglés, privado por defecto, repositorio adaptador con mapper) y depende de `identidad` (rol `manager`, `orgId` del `Actor`, nombre de la organización). La interfaz la define el mock "Nueva convocatoria" y "Mis convocatorias" del design system (`oportunext-frontend/docs/design-system`).

## Goals / Non-Goals

**Goals:**
- Que la convocatoria tenga los datos que muestra el mock: categoría con color, habilidades deseadas, imágenes y borradores.
- Geocodificar con OpenStreetMap respetando su política de uso, y que cambiar de proveedor de mapas o de imágenes solo cambie un adaptador.
- Dejar listos los puertos públicos que usan `postulaciones` y `moderacion`, para que trabajen en paralelo.

**Non-Goals:**
- Búsqueda, filtros, "cerca de mí" y detalle público (`convocatorias/busqueda`).
- Denuncias y la decisión de dar de baja (`moderacion`; aquí solo se ejecuta la baja).
- Conteo de postulantes en "mis convocatorias" (lo expone `postulaciones`).
- Eliminar convocatorias o borradores, y duplicar una convocatoria.

## Decisions

### Dos módulos: `opportunity` y `location`
`opportunity` (`src/modules/opportunity`) gestiona las convocatorias. `location` (`src/modules/location`) carga la división territorial del INEI y la expone con un puerto público `LocationPort` (buscar un distrito por código o por nombres, con su punto central).

**Por qué:** la división territorial no pertenece a las convocatorias: también la usan `convocatorias/busqueda` (punto de referencia de "cerca de mí") y, más adelante, `perfiles`. **Alternativa descartada:** guardar departamento, provincia y distrito como texto libre en la convocatoria (como hoy en perfiles); no permite filtrar de forma confiable ni calcular distancias.

### Estados y vencimiento
Estado guardado: `draft`, `published` o `removed`. El estado `closed` se calcula al leer: una convocatoria `published` cuya fecha de cierre ya pasó (en la zona horaria `America/Lima`) se muestra como `closed`.

**Por qué:** calcularlo al leer evita un proceso programado (el worker de ADR-008 aún no existe) y nunca queda desfasado. **Alternativa descartada:** un job diario que cambie el estado; agrega infraestructura y una ventana en la que una convocatoria vencida sigue visible.

### Borrador y publicación separados
`POST /opportunities` crea un borrador con validación de formato y longitud, sin campos obligatorios salvo el título. `PATCH` lo edita. `POST /opportunities/:id/publish` aplica todas las reglas de publicación. Una convocatoria publicada se puede editar, pero cada edición vuelve a validar las reglas de publicación.

**Por qué:** el mock tiene "Guardar borrador" y "Publicar convocatoria", y las imágenes necesitan una convocatoria existente a la que asociarse. Publicar sin pasar por borrador es crear y publicar en dos llamadas.

### Datos en inglés
Tabla `opportunities`; categorías `education`, `environment`, `health`, `culture`, `animals` y `food`; modalidades `in_person`, `hybrid` y `remote`; origen de la baja `report` o `admin`. Límites: título hasta 120 caracteres, descripción hasta 5000, requisitos hasta 2000, horario hasta 120, dirección hasta 200, hasta 15 habilidades de hasta 40 caracteres, cupos de 1 a 1000 y motivo de baja hasta 500.

### Geocodificación con Nominatim (OpenStreetMap)
`GeocodingPort.geocode({ address, district, province, department })` devuelve `{ lat, lng }` o `null`. El adaptador `NominatimGeocoder` cumple la política de uso de Nominatim:
- Solo se llama cuando el gestor pulsa "Ubicar" (`POST /opportunities/geocode`), nunca mientras escribe: la política prohíbe el autocompletado.
- Consulta estructurada (`street`, `city`, `county`, `state`, `countrycodes=pe`, `accept-language=es`, `limit=1`) y, si no hay resultado, una consulta libre con los mismos datos.
- Cola en el proceso: como máximo una petición por segundo.
- `User-Agent` propio con contacto (`GEOCODING_USER_AGENT`), obligatorio si el proveedor está activo.
- Caché en la tabla `geocoding_cache` (clave: hash de la consulta normalizada): 30 días para los aciertos y 1 día para las direcciones no encontradas, para no repetir consultas idénticas.
- `GEOCODING_PROVIDER=nominatim|disabled`: con `disabled` siempre devuelve `null`, y el gestor ubica el marcador a mano. Así se puede apagar el servicio sin cambiar código, como pide la política.
- Si Nominatim falla o tarda más de 5 segundos, se registra el error y se devuelve `null`: la geocodificación nunca bloquea la publicación.

El endpoint tiene su propio límite de intentos (`THROTTLE_GEOCODE_LIMIT`, 10 por minuto por IP). Las coordenadas que se guardan deben estar dentro del Perú (latitud entre -18.5 y 0.1, longitud entre -81.5 y -68.5).

**Por qué:** es el proveedor elegido (ADR-015) y no tiene costo. **Alternativa descartada:** geocodificar en el navegador; expone el servicio a abusos y no permite la caché ni la cola.

### Imágenes en Cloudinary con subida firmada
`OpportunityImageStoragePort` (firmar subida, comprobar una imagen subida, URL de entrega, borrar). El adaptador `CloudinaryImageStorage` usa el SDK oficial `cloudinary`:
1. `POST /opportunities/:id/images/upload-signature` devuelve la URL de subida de Cloudinary y los campos firmados: `public_id` único con la carpeta de la convocatoria como prefijo (`oportunext/opportunities/<id>/<uuid>`), `asset_folder` con esa misma carpeta, formatos `jpg`, `png` y `webp`, y la marca de tiempo. La cuenta usa carpetas dinámicas, por eso se firman `public_id` y `asset_folder` en vez del parámetro `folder`. La firma usa el API secret, que nunca sale del backend, y Cloudinary rechaza con 401 cualquier campo alterado.
2. El navegador sube el archivo directamente a Cloudinary.
3. `POST /opportunities/:id/images` con el `publicId` hace que el backend lo consulte en la Admin API: debe existir, estar en la carpeta de esa convocatoria, tener un formato permitido y pesar hasta 5 MB. Si no cumple, se borra y se responde 400.
4. La entrega es la URL pública `res.cloudinary.com` con `f_auto,q_auto,c_limit,w_1600`.

Las imágenes se guardan en la tabla `opportunity_images` (tipo `cover` o `gallery`, posición y `public_id`). Si faltan las credenciales, el adaptador responde 503 `SERVICE_UNAVAILABLE` al pedir una firma, pero la API arranca igual.

**Por qué:** las imágenes de una convocatoria son públicas, y Cloudinary las entrega optimizadas desde su CDN sin pasar por la API (ADR-017). **Alternativa descartada:** subir el archivo a la API y reenviarlo; ocupa memoria y ancho de banda del servidor.

### Puertos públicos para otros módulos
- `OpportunityPort.findForApplication(id)`: `{ id, organizationId, title, status, acceptsApplications }` o `null`. Lo usa `postulaciones`.
- `OpportunityRemovalPort.remove(id, { reason, origin, actorId })`: solo para convocatorias `published`; si no, error `OPPORTUNITY_NOT_EDITABLE`. Lo usa `moderacion`.

**Por qué:** otro módulo nunca escribe en `opportunities` (ADR-005); estos puertos son lo único que exporta `OpportunityModule`.

### Nombre de la organización con un JOIN de solo lectura
Las respuestas incluyen `organization: { id, name }`, leído con un JOIN de solo lectura sobre `organizations` en el adaptador de consulta (ADR-005).

### División territorial desde `ubigeo-peru-aumentado`
Una migración de datos inserta los 25 departamentos, 196 provincias y 1892 distritos del repositorio `jmcastagnetto/ubigeo-peru-aumentado` (licencia MIT; atribución en el encabezado de la migración), con nombres en formato título y el punto central de cada distrito. Los 18 distritos sin coordenadas usan el punto central de su provincia. El distrito de San Antonio (Mariscal Nieto, Moquegua) no tiene código INEI en la fuente y queda fuera hasta tener uno confiable.

### Contrato de la API
Mismas convenciones que `identidad` (JSON en camelCase, errores `{ statusCode, code, message, fields? }`, listados `{ items, total, page, pageSize }`). Fechas como `YYYY-MM-DD`.

`Opportunity` = `{ id, status, title, description, requirements, category, skills, modality, schedule, startDate, endDate, slots, location: { districtCode, district, province, department, address, lat, lng } | null, coverImage: { id, url } | null, gallery: [{ id, url }], organization: { id, name }, removal: { reason, origin, removedAt } | null, publishedAt, createdAt, updatedAt }`.

`OpportunityInput` = los campos editables de `Opportunity` (`title`, `description`, `requirements`, `category`, `skills`, `modality`, `schedule`, `startDate`, `endDate`, `slots`, `location: { districtCode, address, lat, lng } | null`), todos opcionales en el borrador.

| Endpoint | Acceso | Cuerpo / query | Éxito | Errores propios |
|---|---|---|---|---|
| `POST /opportunities` | `manager` | `OpportunityInput` | 201 `Opportunity` (`draft`) | 400 `VALIDATION_ERROR`, 403 `FORBIDDEN` (gestor sin organización) |
| `PATCH /opportunities/:id` | `manager` dueño | `OpportunityInput` parcial | 200 `Opportunity` | 400, 403, 404 `NOT_FOUND`, 409 `OPPORTUNITY_NOT_EDITABLE` |
| `POST /opportunities/:id/publish` | `manager` dueño | — | 200 `Opportunity` (`published`) | 400 `VALIDATION_ERROR` con los campos faltantes, 403, 404, 409 |
| `GET /opportunities/mine` | `manager` | `?status&page&pageSize` | 200 página de `Opportunity` | 400 |
| `GET /opportunities/mine/:id` | `manager` dueño | — | 200 `Opportunity` | 403, 404 |
| `POST /opportunities/geocode` | `manager`, limitado | `{ address, districtCode }` | 200 `{ location: { lat, lng } \| null }` | 400, 429 `TOO_MANY_REQUESTS` |
| `POST /opportunities/:id/images/upload-signature` | `manager` dueño | `{ kind: 'cover' \| 'gallery' }` | 200 `{ uploadUrl, fields: { api_key, timestamp, signature, public_id, asset_folder, allowed_formats } }` | 400 (galería llena), 403, 404, 409, 503 `SERVICE_UNAVAILABLE` |
| `POST /opportunities/:id/images` | `manager` dueño | `{ kind, publicId }` | 200 `Opportunity` | 400 `VALIDATION_ERROR`, 403, 404, 409 |
| `DELETE /opportunities/:id/images/:imageId` | `manager` dueño | — | 200 `Opportunity` | 403, 404, 409 |
| `GET /admin/opportunities` | `admin` | `?status&page&pageSize` | 200 página de `Opportunity` | 403 |
| `GET /locations/departments` | con sesión | — | 200 `[{ code, name }]` | — |
| `GET /locations/departments/:code/provinces` | con sesión | — | 200 `[{ code, name }]` | 404 `NOT_FOUND` |
| `GET /locations/provinces/:code/districts` | con sesión | — | 200 `[{ code, name, lat, lng }]` | 404 `NOT_FOUND` |

`status` en el filtro acepta `draft`, `published`, `closed` y `removed`.

## Riesgos / Trade-offs

- **[Riesgo]** Nominatim bloquea el acceso por uso excesivo → **[Mitigación]** cola de 1 por segundo, caché, límite por IP, `User-Agent` con contacto e interruptor `GEOCODING_PROVIDER=disabled`; el gestor siempre puede ubicar el marcador a mano.
- **[Riesgo]** La cola de 1 por segundo vive en memoria y no se comparte entre instancias → **[Mitigación]** suficiente con una instancia de la API; si escala, pasar la cola a Redis.
- **[Riesgo]** El plan gratuito de Cloudinary se agota → **[Mitigación]** entrega con `f_auto,q_auto` y ancho máximo; el puerto permite pasar a S3 (ADR-010) cambiando solo el adaptador.
- **[Riesgo]** Imágenes subidas que nunca se confirman quedan huérfanas en Cloudinary → **[Mitigación]** aceptado para el MVP; la carpeta por convocatoria permite limpiarlas después.
- **[Riesgo]** Los nombres del ubigeo no traen tildes → **[Mitigación]** aceptado para el MVP; corregirlos es solo actualizar datos.
- **[Riesgo]** La clave foránea a `organizations` acopla las migraciones de dos módulos → **[Mitigación]** solo protege la integridad; la escritura sigue siendo exclusiva de cada módulo.

## Migration Plan

1. `AddLocations`: tablas `location_departments`, `location_provinces` y `location_districts`, con los datos del INEI.
2. `AddOpportunities`: tipos enum, tablas `opportunities`, `opportunity_images` y `geocoding_cache`, e índices por organización y por estado y fecha de cierre.
3. Despliegue: `npm run migration:run`. Rollback: `npm run migration:revert`, en orden inverso; no hay módulos que dependan todavía de estas tablas.
4. Variables nuevas: `GEOCODING_PROVIDER` (`disabled` por defecto), `GEOCODING_USER_AGENT`, `GEOCODING_BASE_URL`, `THROTTLE_GEOCODE_LIMIT`, `THROTTLE_GEOCODE_TTL_SECONDS`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`.

## Open Questions

- Proveedor de mapas propio o pago si el volumen supera la política de Nominatim: no aplica al piloto.
- Corregir las tildes de los nombres del ubigeo: mejora de datos, sin cambio de comportamiento.

# Tasks

## 1. División territorial (módulo `location`)

- [x] 1.1 Migración de datos `AddLocations` con los departamentos, provincias y distritos de `ubigeo-peru-aumentado` (MIT, con atribución) y el punto central de cada distrito, y verificar que `npm run migration:run` y `npm run migration:revert` aplican y revierten limpio, con 25, 196 y 1892 filas
- [x] 1.2 Dominio, `LocationRepositoryPort` y `LocationPort` público (distrito por código o por nombres, con el punto central de su provincia cuando no tiene uno propio), y verificar con test unitario "Distrito sin coordenadas propias"
- [x] 1.3 `LocationController` con los endpoints `/locations/*` del contrato, y verificar con tests e2e "Provincias de un departamento" y "Departamento o provincia inexistente"

## 2. Dominio y puertos de `opportunity`

- [x] 2.1 Entidad `Opportunity` sin imports de `@nestjs/*` ni del ORM: borrador, reglas de publicación (campos obligatorios, fechas, cupos, ubicación dentro del Perú), estado `closed` calculado en `America/Lima`, edición solo en `draft` o `published`, imágenes (una principal y hasta 6 de galería) y baja con motivo y origen; verificar con tests unitarios por cada regla
- [x] 2.2 Puertos en `application/ports`: `OpportunityRepositoryPort`, `OpportunityQueryPort` (listados con el nombre de la organización), `GeocodingPort`, `OpportunityImageStoragePort`, y los públicos `OpportunityPort` y `OpportunityRemovalPort`

## 3. Casos de uso (con tests de dominio)

- [x] 3.1 "Crear borrador" y "Editar" (solo gestores de la organización dueña; una convocatoria publicada se revalida), y verificar con tests unitarios "Guardar un borrador incompleto", "Gestor edita su propia convocatoria", "Gestor intenta editar una convocatoria de otra organización", "Convocatoria inexistente" y "Convocatoria cerrada o dada de baja"
- [x] 3.2 "Publicar", y verificar con tests unitarios "Publicación exitosa", "Datos obligatorios incompletos", "Fechas o cupos inválidos", "Categoría fuera de la lista", "Convocatoria virtual sin ubicación", "Coordenadas fuera del Perú" y "Distrito inexistente"
- [x] 3.3 "Geocodificar dirección", y verificar con tests unitarios "Dirección encontrada" y "Dirección no encontrada"
- [x] 3.4 "Firmar subida", "Confirmar imagen" y "Quitar imagen", y verificar con tests unitarios "Agregar la imagen principal", "Imagen no permitida" y "Galería llena"
- [x] 3.5 "Mis convocatorias", "Listado del administrador" y "Dar de baja" (puerto público), y verificar con tests unitarios "Ver mis convocatorias", "Convocatoria vencida", "Convocatoria dada de baja" y "Baja de una convocatoria que no está publicada"

## 4. Persistencia (TypeORM)

- [x] 4.1 Modelos ORM en `*.orm.entity.ts` y repositorio adaptador con mapper que implementan `OpportunityRepositoryPort` y `OpportunityQueryPort` (JOIN de solo lectura a `organizations`); la entidad ORM no implementa el puerto. Verificar con prueba de integración contra Postgres que el mapper conserva todos los campos y las imágenes
- [x] 4.2 Migración `AddOpportunities` (tipos enum, `opportunities`, `opportunity_images`, `geocoding_cache` e índices), y verificar que `npm run migration:run` y `npm run migration:revert` aplican y revierten limpio

## 5. Adaptadores de salida

- [ ] 5.1 `NominatimGeocoder`: consulta estructurada y libre, cola de 1 petición por segundo, `User-Agent` obligatorio, caché en `geocoding_cache`, tiempo máximo de 5 segundos e interruptor `GEOCODING_PROVIDER`; verificar con tests unitarios (con `fetch` simulado) la cola, la caché de aciertos y de fallos, y que un error devuelve `null`
- [ ] 5.2 `CloudinaryImageStorage` con el SDK `cloudinary`: firma con carpeta, `public_id` y formatos; comprobación por la Admin API (carpeta, formato y tamaño); URL de entrega con `f_auto,q_auto`; borrado; y 503 si faltan credenciales. Verificar con tests unitarios que la firma coincide con la de Cloudinary y que una imagen fuera de su carpeta se rechaza
- [ ] 5.3 Adaptadores falsos de geocodificación y de imágenes para los tests e2e, y variables nuevas en `.env.example` y en la validación del entorno

## 6. Adaptadores de entrada (HTTP)

- [ ] 6.1 `OpportunityController` y `AdminOpportunityController` con los endpoints de la tabla «Contrato de la API» y su validación Zod, más la política de límite `geocode` en el `RateLimitGuard`; verificar con tests e2e que cada endpoint responde los códigos de la tabla, incluido "Acceso de otro rol"

## 7. Verificación de extremo a extremo

- [ ] 7.1 Test e2e: crear un borrador → agregar la imagen principal → publicar una convocatoria presencial en Cusco → aparece en "mis convocatorias" como `published`, con distrito y coordenadas, y verificar que pasa en CI (`npm run test:e2e`)
- [ ] 7.2 Test e2e: un gestor de otra organización no puede editar, publicar ni cambiar imágenes (403), y verificar que pasa en CI
- [ ] 7.3 Test e2e: una convocatoria con la fecha de cierre vencida aparece como `closed` y no se puede editar (409); una dada de baja por el puerto público muestra el motivo al gestor, y verificar que pasa en CI

## Workflow follow-up

- Registrar en `oportunext-arquitectura` el ADR-015 actualizado (OpenStreetMap: Leaflet, mosaicos y Nominatim) y el ADR-017 (Cloudinary para imágenes públicas).
- Cargar en Railway las variables `GEOCODING_*` y `CLOUDINARY_*`, y avisar a Alwin que `OpportunityPort` y `GET /admin/opportunities` quedan disponibles con este contrato.
- Archivar el change una vez revisado e implementado.

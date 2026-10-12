# Design

## Context

Depende de `identidad`: el perfil pertenece a un `User` con `role = voluntario`. `identidad` ya cubre email, contraseña, sesión/tokens, rol, estado de cuenta, consentimiento base, cuentas de gestor/administrador, organizaciones piloto y autorización por rol.

`perfiles` no duplica esos datos. Guarda datos del voluntario como postulante: identidad civil visible/parcialmente visible, presentación, ubicación, disponibilidad, habilidades, intereses, experiencia, bio, CV e imágenes.

Usa AWS S3 para CV e imágenes, ya previsto en la arquitectura del MVP 1.

## Goals / Non-Goals

**Goals:**
- Que "perfil completo" sea una verdad única calculada por backend.
- Separar datos sensibles (documento) de la vista que reciben gestores.
- Subir CV e imágenes sin cargar archivos grandes en memoria del proceso Node.
- Permitir catálogos sugeridos sin bloquear texto libre donde el producto lo necesita.

**Non-Goals:**
- Versionado de CVs o imágenes (solo vigentes).
- Validar el contenido semántico del CV.
- Usar modalidad preferida. El perfil no tendrá `modality`.
- Ubicación exacta o dirección completa.
- Catálogo oficial de ubigeo desde este change.

## Decisions

### Contrato de datos del perfil
El perfil usa este contrato para MVP:

- `firstName`: nombres del postulante.
- `lastName`: apellidos del postulante.
- `documentType`: tipo de documento de identidad.
- `documentNumber`: número de documento de identidad.
- `birthDate`: fecha de nacimiento.
- `department`, `province`, `district`: ubicación aproximada, sin dirección exacta.
- `profilePhotoKey`: foto de perfil vigente.
- `bannerPhotoKey`: foto de banner vigente, opcional para completitud.
- `galleryPhotoKeys`: galería de fotos, opcional para completitud.
- `skills`: habilidades. El frontend sugiere un catálogo, pero el backend acepta también texto libre.
- `interests`: intereses desde tags/categorías definidas.
- `experience`: texto libre.
- `bio`: texto libre.
- `availability`: valor desde catálogo de opciones de disponibilidad.
- `cvKey`: CV vigente en S3, opcional.

### Datos mínimos vs perfil completo
Hay dos niveles:

- **Mínimos duros para guardar perfil:** `firstName`, `lastName`, `documentType`, `documentNumber`.
- **Perfil completo:** todos los campos del perfil llenos excepto `bannerPhotoKey`, `galleryPhotoKeys` y `cvKey`.

Campos necesarios para `isComplete = true`:

- `firstName`
- `lastName`
- `documentType`
- `documentNumber`
- `birthDate`
- `department`
- `province`
- `district`
- `profilePhotoKey`
- `skills`
- `interests`
- `experience`
- `bio`
- `availability`

`isComplete` no se almacena como columna. Se calcula al leer y se devuelve junto con `missingFields`.

### Catálogos y texto libre
`skills` guarda una lista de objetos para distinguir habilidades sugeridas y libres:

```json
{
  "label": "Fotografia",
  "source": "catalog"
}
```

`source` acepta `catalog | free_text`. El frontend gestiona las sugerencias del catálogo; el backend valida forma, normaliza texto y persiste ambas fuentes.

`interests` guarda tags/categorías definidas por producto. En MVP el backend acepta strings normalizados para no bloquear al frontend, pero no acepta texto libre arbitrario cuando exista catálogo backend. Hasta que exista ese catálogo backend, las categorías válidas viven como contrato compartido con frontend.

`availability` es un string de catálogo, no bloques horarios. El catálogo inicial recomendado es:

- `weekday_mornings`
- `weekday_afternoons`
- `weekday_evenings`
- `weekends`
- `flexible`

### Ubicación
La ubicación usa `department`, `province`, `district` como texto normalizado. No se guarda dirección exacta. No se requiere para guardar el perfil, pero sí cuenta para completitud.

La futura migración a ubigeo/catálogo oficial queda fuera de este change.

### CV
El CV es opcional:

- solo PDF;
- máximo 5 MB;
- reemplazable;
- solo se expone el vigente;
- visible/descargable por gestores autorizados desde `postulaciones`;
- visible por administradores para soporte/auditoría.

La subida usa URL prefirmada de S3. La key se genera en backend con este patrón lógico:

```text
perfiles/{userId}/cv/{uuid}.pdf
```

El cliente no puede elegir la key. `POST /perfil/cv/confirmar` verifica existencia con `HEAD`, valida `Content-Type` y tamaño cuando el proveedor lo permita, guarda esa key como CV vigente y deja de referenciar la anterior.

### Imágenes
Foto de perfil, banner y galería usan URL prefirmada de S3. El backend acepta `image/jpeg`, `image/png` y `image/webp`.

Límites recomendados:

- foto de perfil: máximo 3 MB;
- banner: máximo 5 MB;
- cada foto de galería: máximo 5 MB;
- galería: máximo 12 fotos.

La foto de perfil cuenta para completitud. Banner y galería no cuentan.

### Validaciones
El backend valida y normaliza antes de persistir:

- `firstName`, `lastName`: 2 a 80 caracteres.
- `documentType`: enum inicial `dni | carnet_extranjeria | pasaporte`.
- `documentNumber`: 4 a 20 caracteres alfanuméricos.
- `birthDate`: fecha ISO `YYYY-MM-DD`, no futura.
- `department`, `province`, `district`: 2 a 80 caracteres cada uno cuando se envían.
- `skills`: máximo 25 items; cada `label` de 2 a 60 caracteres; duplicados se eliminan case-insensitive.
- `interests`: sin límite de negocio; límite técnico recomendado de 50 items por payload; cada item de 2 a 60 caracteres.
- `experience`: máximo 2000 caracteres.
- `bio`: máximo 500 caracteres.
- `availability`: debe pertenecer al catálogo acordado.
- Strings vacíos se tratan como ausentes.

### Contrato de la API
Esta sección es la fuente de verdad del contrato con `oportunext-frontend`: sus handlers de MSW la siguen.

**Convenciones:**
- Cuerpos en JSON con campos en camelCase. Las tablas usan snake_case y los mappers traducen.
- El access token viaja en `Authorization: Bearer <token>`.
- Roles autorizados: `volunteer` para autogestión; `manager` y `admin` acceden en vista de solo lectura según sus permisos en `postulaciones` y soporte.
- El perfil (`ProfileView`) se devuelve formateado con `hasCv`, `isComplete` y `missingFields`.
- Errores: `{ statusCode, code, message, fields? }`, donde `fields` es `[{ field, message }]` y aparece en `VALIDATION_ERROR`.

**Endpoints:**

| Endpoint | Acceso | Cuerpo / query | Éxito | Errores propios |
|---|---|---|---|---|
| `GET /perfil` | `volunteer` | — | 200 `ProfileView` | 401 `UNAUTHENTICATED`, 403 `FORBIDDEN` |
| `PUT /perfil` | `volunteer` | `{ firstName, lastName, documentType, documentNumber, birthDate?, department?, province?, district?, skills?, interests?, experience?, bio?, availability? }` | 200 `ProfileView` | 400 `VALIDATION_ERROR`, 401 `UNAUTHENTICATED`, 403 `FORBIDDEN` |
| `POST /perfil/cv/upload-url` | `volunteer` | `{ fileName, contentType, sizeBytes }` | 200 `{ uploadUrl, key, expiresInSeconds, requiredHeaders }` | 400 `INVALID_FILE_TYPE`, 400 `FILE_TOO_LARGE`, 401 `UNAUTHENTICATED` |
| `POST /perfil/cv/confirmar` | `volunteer` | `{ key }` | 200 `ProfileView` | 400 `FILE_NOT_FOUND`, 400 `INVALID_FILE_KEY`, 401 `UNAUTHENTICATED` |
| `POST /perfil/imagenes/upload-url` | `volunteer` | `{ type: 'profile' \| 'banner' \| 'gallery', fileName, contentType, sizeBytes }` | 200 `{ uploadUrl, key, expiresInSeconds, requiredHeaders }` | 400 `INVALID_IMAGE_TYPE`, 400 `FILE_TOO_LARGE`, 401 `UNAUTHENTICATED` |
| `POST /perfil/imagenes/confirmar` | `volunteer` | `{ type: 'profile' \| 'banner' \| 'gallery', key }` | 200 `ProfileView` | 400 `FILE_NOT_FOUND`, 400 `INVALID_FILE_KEY`, 401 `UNAUTHENTICATED` |
| `DELETE /perfil/imagenes/:imageId` | `volunteer` | — | 200 `ProfileView` | 404 `NOT_FOUND`, 401 `UNAUTHENTICATED` |

Detalle de estructuras:

- `GET /perfil` responde el perfil del usuario autenticado. Si todavía no existe, responde un perfil vacío asociado al usuario con `isComplete = false` y `missingFields` indicando los campos faltantes.
- La respuesta de `GET /perfil` y `PUT /perfil` (`ProfileView`) incluye:
```json
{
  "id": "perfil-id",
  "userId": "user-id",
  "firstName": "Ana Maria",
  "lastName": "Torres Ruiz",
  "documentType": "dni",
  "documentNumber": "12345678",
  "birthDate": "1998-04-12",
  "department": "Lima",
  "province": "Lima",
  "district": "Miraflores",
  "profilePhotoUrl": "https://...",
  "bannerPhotoUrl": null,
  "galleryPhotoUrls": [],
  "skills": [
    { "label": "Fotografia", "source": "catalog" }
  ],
  "interests": ["educacion", "medio_ambiente"],
  "experience": "He apoyado campanas comunitarias.",
  "bio": "Me interesa colaborar en proyectos educativos.",
  "availability": "weekends",
  "hasCv": true,
  "isComplete": true,
  "missingFields": []
}
```

### Vistas por rol
El módulo debe distinguir vistas:

- **Voluntario propietario:** ve y edita todo su perfil, incluido documento.
- **Gestor autorizado:** ve el perfil de postulantes a convocatorias de su organización y puede ver/descargar CV vigente, pero no ve `documentNumber`.
- **Administrador:** puede ver todo para soporte/auditoría.

El acceso de gestores ocurre desde `postulaciones`, no desde un buscador público de perfiles.

## Riesgos / Trade-offs

- **[Riesgo]** Documento de identidad expuesto a organizaciones sin necesidad inmediata → **[Mitigación]** la vista de gestor oculta `documentNumber`.
- **[Riesgo]** Intereses definidos solo en frontend se desincronizan → **[Mitigación]** mantener contrato compartido y migrar a catálogo backend cuando el producto estabilice categorías.
- **[Riesgo]** Ubicación como texto genera variantes → **[Mitigación]** normalización básica y futura migración a ubigeo.
- **[Riesgo]** Confirmar archivos inexistentes o ajenos → **[Mitigación]** verificar `HEAD`, tipo, tamaño y scoping por `userId` antes de guardar keys.

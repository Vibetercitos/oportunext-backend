# Design

## Contexto

Los puertos `ProfileFileStoragePort` (módulo `profile`) y `OrganizationFileStoragePort` (módulo `identity`) ya separan el almacenamiento de los casos de uso. Hoy tienen dos adaptadores: `memory` (desarrollo y pruebas) y S3 con URL prefirmada `PUT`. El adaptador de Cloudinary de las convocatorias (`CloudinaryImageStorage`, ADR-017) firma una subida `POST` multipart con `public_id`, `asset_folder` y formatos permitidos.

## Decisiones

### 1. Mismos puertos, adaptadores nuevos

Se agregan `CloudinaryProfileFileStorage` y `CloudinaryOrganizationFileStorage`. Los casos de uso no cambian: el `key` que confirma el navegador es el `public_id` que el backend fijó en la firma, así que se conoce antes de subir, igual que la key de S3.

### 2. Contrato de subida: `method` y `fields`

`ProfileUploadTarget` y `OrganizationUploadTarget` suman:

| Campo | S3 / `memory` | Cloudinary |
|---|---|---|
| `method` | `PUT` | `POST` |
| `uploadUrl` | URL prefirmada | `https://api.cloudinary.com/v1_1/<cloud>/image/upload` |
| `fields` | `{}` | `public_id`, `asset_folder`, `allowed_formats`, `type` (si es privado), `timestamp`, `api_key`, `signature` |
| `requiredHeaders` | `Content-Type` | `{}` |
| `key` | key del objeto | `public_id` |

El navegador hace `PUT` del archivo con `requiredHeaders`, o `POST` de un `FormData` con `fields` más `file`.

### 3. Privacidad por tipo de archivo

| Archivo | Tipo en Cloudinary | Entrega | Por qué |
|---|---|---|---|
| Foto, banner y galería del voluntario | `authenticated` | URL firmada (`sign_url`) con `f_auto,q_auto` y ancho máximo | Es un dato personal: no debe poder listarse ni abrirse sin una URL emitida por la API (ADR-003). |
| CV | `authenticated`, formato `pdf` | `private_download_url` con `expires_at` de 5 minutos, sin `attachment` | Igual que la URL prefirmada de S3: el gestor autorizado recibe un enlace que vence. Sin `attachment` el PDF se abre en el navegador, así el gestor lo previsualiza en la página (el frontend lo muestra en un `iframe` y permite `frame-src https://api.cloudinary.com`). |
| Logo y galería de la organización | `upload` (público) | URL de la CDN con `f_auto,q_auto` y ancho máximo | Cualquier usuario autenticado ve el perfil de la organización; son imágenes públicas como las de las convocatorias. |

**Limitación aceptada:** la URL firmada de una imagen `authenticated` no vence (la expiración por token es de planes pagos). Es una URL de capacidad: no se puede adivinar porque el `public_id` lleva un UUID y no se puede modificar sin romper la firma, pero quien la reciba puede reenviarla. El CV sí vence.

El CV se sube como recurso de imagen con formato `pdf` (Cloudinary analiza los PDF como imágenes de varias páginas): así `allowed_formats=pdf` rechaza en la subida un archivo que no sea PDF, aunque tenga la extensión cambiada.

### 4. Carpetas y validación en la confirmación

- Voluntario: `oportunext/profiles/<userId>/<profile-photo|banner|gallery|cv>/<uuid>`.
- Organización: `oportunext/organizations/<organizationId>/<logo|gallery>/<uuid>`.

`assertObjectExists`:
1. Rechaza un `key` fuera de la carpeta del usuario u organización y del tipo, sin consultar Cloudinary.
2. Consulta el recurso con la Admin API (`resource_type: image` y el `type` que corresponda). Si no existe, rechaza.
3. Comprueba `asset_folder`, formato y tamaño con los mismos límites que S3 (foto 3 MB; banner, galería y CV 5 MB; logo 3 MB). Si no cumple, **borra el recurso** y rechaza.

El tamaño se valida al confirmar porque la subida firmada de Cloudinary no permite fijar un tamaño máximo. El tipo y el tamaño declarados también se validan al pedir la firma, como en S3.

### 5. Utilidades comunes en `shared/infrastructure/cloudinary.ts`

`CloudinaryCredentials`, el tipo `CloudinaryClient`, `signRequest`, `httpCodeOf` y `cloudinaryCredentialsFrom(config)` pasan a `src/shared/infrastructure/cloudinary.ts`. El adaptador de convocatorias las importa de ahí y las reexporta para no romper sus pruebas. Es infraestructura compartida, no dominio (ADR-005).

### 6. Driver y arranque en producción

`PROFILE_STORAGE_DRIVER` pasa a `memory | s3 | cloudinary`, opcional. Se resuelve así:

- Valor explícito: se usa ese.
- Sin valor: `cloudinary` si `NODE_ENV=production`, `memory` en el resto.
- `memory` con `NODE_ENV=production`: la validación del entorno falla y la app no arranca.

Así el despliegue actual pasa a Cloudinary sin tocar variables (ya tiene `CLOUDINARY_*`), y las pruebas siguen con `memory`. Sin credenciales, el adaptador responde `503 SERVICE_UNAVAILABLE` al pedir una firma, igual que las convocatorias, en lugar de impedir el arranque.

## Riesgos

- **Entrega de PDF en el plan gratuito:** viene bloqueada hasta activar *Allow delivery of PDF and ZIP files* en la consola. Queda como paso de operación en el README.
- **Cuota del plan gratuito:** imágenes y CVs comparten la cuota con las convocatorias. Para el piloto alcanza; se revisa si crece.
- **Datos existentes:** no hay keys de S3 en el despliegue (las subidas nunca funcionaron allí), así que no hace falta migrar.

## Contrato de la API

| Método y ruta | Cambio |
|---|---|
| `POST /perfil/cv/upload-url` | Respuesta suma `method` y `fields` |
| `POST /perfil/imagenes/upload-url` | Respuesta suma `method` y `fields` |
| `POST /organizaciones/:id/imagenes/upload-url` | Respuesta suma `method` y `fields` |
| Confirmaciones (`/perfil/cv/confirmar`, `/perfil/imagenes/confirmar`, `/organizaciones/:id/imagenes/*/confirmar`) | Sin cambios: reciben el `key` (ahora el `public_id`) |
| Todas las anteriores sin credenciales de Cloudinary | `503 SERVICE_UNAVAILABLE` |

Ejemplo de respuesta con Cloudinary:

```json
{
  "method": "POST",
  "uploadUrl": "https://api.cloudinary.com/v1_1/demo/image/upload",
  "key": "oportunext/profiles/<userId>/cv/<uuid>",
  "fields": {
    "public_id": "oportunext/profiles/<userId>/cv/<uuid>",
    "asset_folder": "oportunext/profiles/<userId>/cv",
    "allowed_formats": "pdf",
    "type": "authenticated",
    "timestamp": "1791844301",
    "api_key": "…",
    "signature": "…"
  },
  "requiredHeaders": {},
  "expiresInSeconds": 3600
}
```

`expiresInSeconds` es 3600 porque Cloudinary acepta una firma durante una hora desde su `timestamp`.

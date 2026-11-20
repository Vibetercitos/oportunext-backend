# Proposal

## Why

En el entorno desplegado no se puede subir ningún archivo de perfiles ni de organizaciones: foto, banner, galería y CV del voluntario, ni el logo y la galería de la organización. El almacenamiento queda en modo `memory` (la URL de subida es `memory://...` y el navegador no puede usarla) porque el bucket de S3 del ADR-010 nunca se configuró. Sin CV, el gestor no puede revisarlo (paso 7 de la demo). Las imágenes de las convocatorias ya funcionan con Cloudinary (ADR-017) y la cuenta ya está configurada en el despliegue.

## What Changes

- Nuevo driver `cloudinary` para el almacenamiento de perfiles y organizaciones, con subida firmada directa desde el navegador, igual que las imágenes de las convocatorias.
  - **Foto, banner y galería del voluntario:** privadas (`authenticated`), entregadas con URL firmada.
  - **CV:** privado (`authenticated`), entregado con un enlace de descarga firmado que vence a los 5 minutos.
  - **Logo y galería de la organización:** públicos, entregados desde la CDN optimizados.
- La confirmación verifica en Cloudinary que el archivo exista, esté en su carpeta y respete formato y tamaño; si no cumple, lo borra y rechaza la confirmación.
- El contrato de `upload-url` (perfil y organización) suma `method` (`PUT` o `POST`) y `fields` (campos del formulario firmado). Es compatible: S3 y `memory` siguen respondiendo `PUT` sin campos.
- `PROFILE_STORAGE_DRIVER` acepta `memory`, `s3` o `cloudinary`. Si no se define, vale `cloudinary` en producción y `memory` en el resto. **En producción, `memory` impide arrancar**: ya no puede volver a quedar el almacenamiento falso sin que se note.
- Sin credenciales de Cloudinary, las subidas responden `503 SERVICE_UNAVAILABLE`, como las imágenes de las convocatorias.

## Capabilities

### New Capabilities

### Modified Capabilities
- `perfiles`: subida del CV y de las imágenes con autorización firmada; privacidad de las imágenes y del enlace del CV; el almacenamiento falso no se permite en producción.
- `organizaciones`: la subida del logo y la galería deja de exigir una URL prefirmada de S3.

## Impact

- Módulos `profile` e `identity`: nuevos adaptadores de Cloudinary detrás de los puertos existentes (`ProfileFileStoragePort` y `OrganizationFileStoragePort`); los casos de uso y el dominio no cambian.
- `src/shared/infrastructure`: utilidades comunes de Cloudinary (credenciales, firma, cliente), que también usa el adaptador de convocatorias.
- Configuración: nuevo valor `cloudinary` en `PROFILE_STORAGE_DRIVER` y regla de arranque en producción.
- API: `POST /perfil/cv/upload-url`, `POST /perfil/imagenes/upload-url` y `POST /organizaciones/:id/imagenes/upload-url` suman `method` y `fields`. El frontend debe usar `POST` multipart cuando corresponda (change hermano en oportunext-frontend).
- Operación: en la cuenta de Cloudinary hay que activar *Settings > Security > "Allow delivery of PDF and ZIP files"*; en el plan gratuito viene desactivado y sin eso el CV no se puede descargar.
- Sin migraciones: las columnas ya guardan una key de texto; ahora guardan el `public_id`.
- Arquitectura: amplía el ADR-017 a archivos privados; se registra en un ADR nuevo del repo de arquitectura.

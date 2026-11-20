# Spec Delta

## MODIFIED Requirements

### Requirement: Subir logo y galería de imágenes
El sistema SHALL permitir que el gestor suba un logo (una imagen vigente, reemplazable) y varias imágenes de galería para su organización, mediante una autorización de subida emitida por el backend, con el mismo patrón de validación de tipo y tamaño que `perfiles`.

El sistema SHALL entregar el logo y la galería como imágenes públicas y optimizadas, porque cualquier usuario autenticado puede ver el perfil de una organización.

#### Scenario: Subir logo
- **WHEN** el gestor solicita una autorización de subida para una imagen válida, la sube y confirma la key
- **THEN** el sistema verifica que el archivo exista y lo guarda como logo vigente, dejando de referenciar el anterior

#### Scenario: Agregar imagen a la galería
- **WHEN** el gestor confirma una nueva imagen de galería válida
- **THEN** el sistema la agrega a la galería de la organización

#### Scenario: Formato no soportado
- **WHEN** el gestor intenta subir un archivo que no es una imagen soportada
- **THEN** el sistema rechaza la subida

#### Scenario: Imagen subida que no cumple
- **WHEN** el gestor confirma una imagen que supera el tamaño máximo, no tiene un formato permitido o no está en la carpeta de su organización
- **THEN** el sistema rechaza la confirmación sin cambiar el logo ni la galería

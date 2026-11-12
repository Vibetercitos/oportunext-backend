# Proposal

## Why

Hoy la foto de perfil es obligatoria para que el perfil cuente como completo, y sin perfil completo un voluntario no puede postular. En el entorno desplegado la subida de imágenes del perfil no funciona (el almacenamiento queda en modo `memory`, ver ADR-017), así que nadie puede postular. Además, la foto no aporta a la decisión del gestor, puede introducir sesgo por apariencia en la selección y es un dato personal que no hace falta para postular (principio de proporcionalidad de la Ley 29733).

## What Changes

- La foto de perfil deja de ser requisito de completitud: un perfil sin foto puede estar completo y postular.
- `missingFields` deja de incluir `profilePhoto`. El valor sale del contrato de la API: el frontend que lo muestre como faltante debe dejar de hacerlo (change hermano en oportunext-frontend).
- La subida, el reemplazo y la visualización de la foto no cambian: sigue siendo un campo opcional del perfil.
- No hay migración: la columna `profile_photo_key` ya es nullable y la completitud se calcula al leer, así que los perfiles existentes a los que solo les faltaba la foto pasan a completos sin tocar datos.

## Capabilities

### New Capabilities

### Modified Capabilities
- `perfiles`: el requisito "Calcular completitud del perfil" excluye la foto de perfil, como ya excluía banner, galería y CV.

## Impact

- Dominio de perfiles: regla de completitud y lista de campos faltantes posibles.
- API: `GET /perfil` y `PUT /perfil` ya no devuelven `profilePhoto` en `missingFields`. Es un cambio compatible (solo quita un valor posible).
- Postulaciones: sin cambios de código; `POST` de postulación acepta voluntarios sin foto porque consulta la misma completitud.
- La subida de imágenes del perfil en el entorno desplegado sigue rota; se resuelve aparte (imágenes del perfil en Cloudinary).

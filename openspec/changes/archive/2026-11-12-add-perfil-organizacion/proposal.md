# Proposal

## Why

Hoy una organización solo tiene nombre y estado activo/inactivo — el voluntario no tiene forma de saber a quién se postula. `mvp1-alcance-y-flujos.md` (F15) agrega que el gestor complete el perfil de su organización (descripción, rubro, ubicación, logo, galería, redes), visible para los voluntarios. No es autoregistro: el administrador sigue siendo el único que da de alta una organización (A1); esto solo agrega la edición de su perfil por el gestor dueño.

## What Changes

- El gestor edita el perfil de su propia organización: descripción, rubro/categoría, ubicación (departamento/provincia/distrito), logo, galería de imágenes y redes sociales — todos opcionales, no bloquean publicar convocatorias.
- El voluntario puede ver el perfil de una organización, incluida la lista de sus convocatorias publicadas (derivada, no es un campo propio).
- El logo y la galería se suben con el mismo patrón de URL prefirmada que ya usa `perfiles` para CV/imágenes del voluntario.

## Capabilities

### New Capabilities
(ninguna)

### Modified Capabilities
- `organizaciones`: agrega los campos de perfil editables por el gestor y su lectura pública (para voluntarios), sin tocar los requirements existentes de alta/listado/activación.

## Impact

- **Backend**: extiende el módulo `identidad` (donde ya vive `organizaciones`), nuevas columnas en la tabla `organizations`, nuevo adaptador de almacenamiento de imágenes reutilizando el patrón de `perfiles` (puede ser el mismo `ProfileFileStoragePort` generalizado, o uno análogo).
- No afecta `convocatorias/publicacion`: la lista de "voluntariados publicados" en el perfil de la organización es una lectura, no una relación nueva que esa capability deba exponer de forma distinta a como ya lo hace.

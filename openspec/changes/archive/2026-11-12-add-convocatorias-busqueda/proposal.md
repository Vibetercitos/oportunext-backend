# Proposal

## Why

El objetivo del MVP 1 es validar que centralizar convocatorias y poder filtrarlas por lo que más pesa en la decisión (categoría, modalidad, horario, ubicación) ayuda a encontrar oportunidades mejor que buscando en redes sociales. Hoy las convocatorias publicadas (`convocatorias/publicacion`) solo las ve su propio gestor: ningún voluntario puede encontrarlas.

## What Changes

- `GET /opportunities`: búsqueda por texto con filtros combinables de categoría, modalidad, franja horaria, fechas y ubicación (departamento, provincia o distrito del INEI), con "incluir virtuales".
- "Cerca de mí": radio de 5, 10, 25 o 50 km desde la ubicación del navegador o, sin permiso, desde el distrito del perfil del voluntario; resultados ordenados por distancia y con la distancia de cada uno.
- `GET /opportunities/:id`: detalle público de una convocatoria visible, con su galería, su ubicación y la distancia al voluntario.
- Solo son visibles las convocatorias publicadas, no vencidas y de organizaciones activas.
- **Franjas horarias** en la convocatoria (mañanas, tardes o noches entre semana y fines de semana): obligatorias para publicar, y base del filtro "Cuándo". El horario en texto se mantiene para el detalle.
- El perfil de una organización muestra sus convocatorias publicadas reales (hoy siempre vacías).

## Capabilities

### New Capabilities
- `convocatorias/busqueda`: búsqueda, filtros, "cerca de mí" y detalle público. Spec en `specs/convocatorias/busqueda/spec.md`.

### Modified Capabilities
- `convocatorias/publicacion`: las franjas horarias pasan a ser obligatorias para publicar.

## Impact

- **Backend**: módulo `opportunity` (lectura nueva, franjas horarias) y adaptador de `OrganizationOpportunitiesPort` de `identity` (perfil de organización). Lee el estado de la organización y el distrito del perfil del voluntario en modo solo lectura.
- **Base de datos**: extensiones `cube` y `earthdistance` (ADR-015; disponibles en el Postgres 18 de Railway), columna `time_slots`, vector de búsqueda generado e índices GIN y GiST.
- **Frontend**: el formulario del gestor agrega las franjas horarias y la búsqueda del voluntario consume este contrato (`add-busqueda-convocatorias`).

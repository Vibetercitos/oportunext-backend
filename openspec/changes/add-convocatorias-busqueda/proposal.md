# Proposal

## Why

El objetivo del MVP 1 es validar que centralizar convocatorias y poder filtrarlas por lo que más pesa en la decisión (área, modalidad, horario, ubicación) ayuda a encontrar oportunidades mejor que buscando en redes sociales. Sin búsqueda y filtros, las convocatorias publicadas (`convocatorias/publicacion`) no cumplen ese objetivo.

## What Changes

- Búsqueda por texto con filtros de área, modalidad, horario y fecha.
- Filtro por ubicación: departamento y, opcionalmente, provincia y distrito, con opción de incluir convocatorias virtuales.
- "Cerca de mí": ordenar por distancia dentro de un radio (5, 10, 25 o 50 km), usando la ubicación del navegador o, si no hay permiso, el distrito del perfil del voluntario.
- Detalle de una convocatoria: toda su información, ubicación en el mapa y distancia al voluntario.
- Solo se devuelven convocatorias publicadas y vigentes.

## Capabilities

### New Capabilities
- `convocatorias/busqueda`: búsqueda por texto, filtros (incluida ubicación), "cerca de mí" y detalle de una convocatoria. Spec en `specs/convocatorias/busqueda/spec.md`.

### Modified Capabilities
(ninguna)

## Impact

- **Backend**: depende de los datos que crea `convocatorias/publicacion` y, para "cerca de mí" sin permiso del navegador, del distrito guardado en `perfiles`. También lee el estado de la organización (capability `organizaciones`) para excluir las convocatorias de organizaciones desactivadas.
- Requiere búsqueda full-text y cálculo de distancias en PostgreSQL — proveedor de mapas y extensión de distancia (PostGIS vs. `cube`/`earthdistance`) son decisiones técnicas ya marcadas como pendientes en `mvp1-alcance-y-flujos.md` (sección 6); no bloquean este spec porque son detalle de implementación.

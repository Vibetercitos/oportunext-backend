# Propuesta: calendario de cierres

## Why

Los estudiantes planifican sus postulaciones a becas por fecha de cierre. La SPA tendrá una vista de calendario que pide, mes a mes, las oportunidades que cierran en ese periodo. Los filtros `from` y `to` actuales buscan convocatorias *activas* en un periodo (se solapan con sus fechas de inicio y fin), no las que *cierran* en él.

## What Changes

- La búsqueda pública acepta `deadlineFrom` y `deadlineTo` (YYYY-MM-DD, ambos o ninguno): devuelve solo las convocatorias visibles cuya fecha de cierre cae en ese rango, de la más próxima a la más lejana. Se combina con los demás filtros (por ejemplo `type=scholarship`).
- Las que no publican fecha de cierre no aparecen en el calendario.

## Capabilities

### Modified Capabilities

- `convocatorias`: filtro por rango de fecha de cierre en la búsqueda.

## Impact

- Solo lectura; sin migración. Cambio hermano en el frontend: vista «Calendario».

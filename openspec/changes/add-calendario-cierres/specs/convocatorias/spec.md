# Delta de especificación: convocatorias

## ADDED Requirements

### Requirement: Buscar por fecha de cierre
La búsqueda pública SHALL aceptar un rango de fecha de cierre (`deadlineFrom` y `deadlineTo`) y SHALL devolver solo las convocatorias visibles cuya fecha de cierre cae en él, ordenadas de la más próxima a la más lejana. SHALL rechazar el rango si falta una de las dos fechas o si la primera es posterior a la segunda.

#### Scenario: Becas que cierran en diciembre
- **WHEN** se busca con `type=scholarship&deadlineFrom=2026-12-01&deadlineTo=2026-12-31`
- **THEN** se reciben las becas visibles que cierran en diciembre de 2026, la más próxima primero, y no las que no publican cierre

#### Scenario: Rango incompleto
- **WHEN** se envía `deadlineFrom` sin `deadlineTo`
- **THEN** la API responde con un error de validación

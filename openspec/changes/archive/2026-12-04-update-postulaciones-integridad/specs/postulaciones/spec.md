# Spec Delta

## ADDED Requirements

### Requirement: Integridad de las postulaciones guardadas
El sistema SHALL guardar cada postulación ligada a una convocatoria y a un usuario existentes, y SHALL guardar su estado solo con uno de los valores *enviada*, *en revisión*, *aceptada*, *rechazada* o *retirada*, aunque el dato no venga del dominio.

#### Scenario: Estado desconocido
- **WHEN** se intenta guardar una postulación con un estado que no es uno de los cinco
- **THEN** la base de datos rechaza la escritura

#### Scenario: Convocatoria inexistente
- **WHEN** se intenta guardar una postulación de una convocatoria que no existe
- **THEN** la base de datos rechaza la escritura

#### Scenario: Borrar una convocatoria con postulaciones
- **WHEN** se intenta borrar una convocatoria o un usuario que tienen postulaciones
- **THEN** la base de datos rechaza el borrado

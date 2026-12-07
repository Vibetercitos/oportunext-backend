# Spec Delta

## ADDED Requirements

### Requirement: Origen verificable de una postulación
El sistema SHALL guardar el origen de una postulación. Para el origen `recommendation`, SHALL exigir el identificador de una recomendación que pertenezca al voluntario, corresponda a la convocatoria y haya sido abierta. Para otros orígenes, SHALL guardar `recommendation_id = null`. Los clientes anteriores que no envíen origen SHALL usar `direct`.

#### Scenario: Postulación directa desde una recomendación
- **WHEN** un voluntario postula a la convocatoria desde una recomendación propia que abrió
- **THEN** la postulación guarda `source = recommendation` y el identificador de esa recomendación

#### Scenario: Recomendación de otro voluntario o convocatoria
- **WHEN** el identificador recibido pertenece a otra persona o a otra convocatoria
- **THEN** se rechaza la postulación y no se crea una fila

#### Scenario: Origen no recomendado
- **WHEN** el voluntario postula desde búsqueda, mapa, perfil de organización o enlace directo
- **THEN** la postulación guarda ese origen y ningún identificador de recomendación

#### Scenario: Cliente anterior
- **WHEN** un cliente no envía origen al postular
- **THEN** la postulación se crea con origen `direct` y sin recomendación asociada

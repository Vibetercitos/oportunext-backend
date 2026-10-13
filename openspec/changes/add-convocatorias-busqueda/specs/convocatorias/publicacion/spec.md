# Spec Delta

## MODIFIED Requirements

### Requirement: Publicar una convocatoria
El sistema SHALL publicar una convocatoria solo si tiene título, descripción, requisitos, categoría, al menos una habilidad deseada, modalidad, horario, al menos una franja horaria (mañanas, tardes o noches entre semana, o fines de semana), fecha de inicio, fecha de cierre, cupos y, si no es virtual, ubicación. Al publicarla, SHALL quedar visible al instante, sin aprobación previa.

#### Scenario: Publicación exitosa
- **WHEN** un gestor publica una convocatoria con todos los datos obligatorios
- **THEN** el sistema responde 200 con la convocatoria en estado `published`, registra la fecha de publicación y queda visible de inmediato

#### Scenario: Datos obligatorios incompletos
- **WHEN** un gestor intenta publicar una convocatoria a la que le falta algún dato obligatorio
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` y la lista de campos que faltan, y la convocatoria sigue sin publicarse

#### Scenario: Fechas o cupos inválidos
- **WHEN** la fecha de cierre es anterior a la de inicio o ya pasó, o los cupos no son un número mayor que cero
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` e indica el campo

#### Scenario: Sin franja horaria
- **WHEN** un gestor intenta publicar una convocatoria sin ninguna franja horaria
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` e indica el campo `timeSlots`

# postulaciones Specification

## Purpose

Permitir que un voluntario postule a una convocatoria y siga su estado, y que el gestor de la organización dueña revise a sus postulantes y decida sobre cada postulación.

## Requirements

### Requirement: Postular a una convocatoria
El sistema SHALL permitir que un voluntario con el perfil completo postule a una convocatoria publicada y vigente, usando los datos de su perfil, y SHALL impedir que postule dos veces a la misma convocatoria.

#### Scenario: Postulación exitosa
- **WHEN** un voluntario con el perfil completo postula a una convocatoria publicada y vigente a la que no postuló antes
- **THEN** el sistema crea la postulación en estado *enviada*

#### Scenario: Perfil incompleto
- **WHEN** un voluntario con el perfil incompleto intenta postular
- **THEN** el sistema rechaza la postulación

#### Scenario: Postulación duplicada
- **WHEN** un voluntario intenta postular dos veces a la misma convocatoria
- **THEN** el sistema rechaza la segunda postulación

### Requirement: Seguimiento de postulaciones
El sistema SHALL permitir que el voluntario vea el estado de todas sus postulaciones.

#### Scenario: Ver mis postulaciones
- **WHEN** un voluntario pide la lista de sus postulaciones
- **THEN** el sistema devuelve cada una con su estado actual

### Requirement: Retirar una postulación
El sistema SHALL permitir que el voluntario retire una postulación propia mientras está *enviada* o *en revisión*, y SHALL impedirlo si ya está *aceptada* o *rechazada*.

#### Scenario: Retiro exitoso
- **WHEN** el voluntario retira una postulación propia en estado *enviada* o *en revisión*
- **THEN** el sistema la pasa a *retirada*

#### Scenario: Retiro de una postulación ya resuelta
- **WHEN** el voluntario intenta retirar una postulación *aceptada* o *rechazada*
- **THEN** el sistema lo impide

### Requirement: Revisión de postulantes por el gestor
El sistema SHALL permitir que un gestor vea el perfil y el CV de quienes postularon a las convocatorias de su propia organización, y SHALL denegar y auditar el acceso al perfil o CV de un voluntario que no postuló a ninguna de sus convocatorias.

#### Scenario: Gestor ve un postulante de su organización
- **WHEN** un gestor pide el perfil y el CV de alguien que postuló a una convocatoria de su organización
- **THEN** el sistema se lo muestra

#### Scenario: Gestor intenta ver un perfil no autorizado
- **WHEN** un gestor pide el perfil o el CV de un voluntario que no postuló a ninguna convocatoria de su organización
- **THEN** el sistema deniega el acceso y lo registra para auditoría

### Requirement: Cambio de estado de una postulación
El sistema SHALL permitir que el gestor de la organización dueña de la convocatoria cambie el estado de una postulación a *en revisión*, *aceptada* o *rechazada*, y SHALL notificar al voluntario en cada cambio.

#### Scenario: Gestor cambia el estado
- **WHEN** un gestor cambia el estado de una postulación de una convocatoria de su organización
- **THEN** el sistema guarda el nuevo estado y dispara una notificación al voluntario

#### Scenario: Gestor intenta cambiar el estado de una postulación ajena
- **WHEN** un gestor intenta cambiar el estado de una postulación de una convocatoria que no es de su organización
- **THEN** el sistema deniega el acceso

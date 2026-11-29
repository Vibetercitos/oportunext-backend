# Spec Delta

## MODIFIED Requirements

### Requirement: Crear y editar perfil de postulante
El sistema SHALL permitir que un usuario con rol `voluntario` cree y edite su perfil con documento de identidad, fecha de nacimiento, ubicación, foto de perfil, foto de banner, galería de fotos, habilidades, intereses, experiencia, bio, disponibilidad y CV. Los nombres y apellidos son datos de la cuenta: el perfil los muestra tal como están en la cuenta.

El sistema SHALL requerir como mínimos duros para guardar el perfil: tipo de documento y número de documento.

#### Scenario: Guardar perfil con mínimos duros
- **WHEN** un voluntario envía tipo de documento y número de documento válidos
- **THEN** el sistema guarda el perfil asociado a su cuenta y lo devuelve con los nombres y apellidos de la cuenta

#### Scenario: Guardar perfil sin mínimos duros
- **WHEN** un voluntario intenta guardar el perfil sin tipo de documento o número de documento
- **THEN** el sistema rechaza la operación

#### Scenario: Nombres enviados con el perfil
- **WHEN** un voluntario guarda el perfil enviando también nombres y apellidos válidos
- **THEN** el sistema actualiza los nombres y apellidos de su cuenta

#### Scenario: Editar un campo del perfil
- **WHEN** el voluntario actualiza un dato ya guardado de su perfil
- **THEN** el sistema guarda el nuevo valor y lo refleja de inmediato

# Spec Delta

## ADDED Requirements

### Requirement: Resumen administrativo de un usuario
El sistema SHALL permitir que el administrador consulte nombre y ubicación del perfil, presencia de CV y recuentos de postulaciones, aceptaciones y denuncias de un usuario, sin revelar claves de archivos ni el contenido de denuncias.

#### Scenario: Usuario existente
- **WHEN** el administrador consulta `GET /admin/users/:id/overview`
- **THEN** el sistema devuelve los datos disponibles y ceros para los recuentos sin actividad

#### Scenario: Usuario sin perfil
- **WHEN** el usuario todavía no completó un perfil
- **THEN** los campos de perfil son nulos y los recuentos siguen disponibles

#### Scenario: Otro rol
- **WHEN** un voluntario o gestor consulta el resumen administrativo
- **THEN** el sistema responde 403

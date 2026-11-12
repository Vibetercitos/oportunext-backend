# Spec Delta

## ADDED Requirements

### Requirement: Contexto visual del listado administrativo de usuarios
El sistema SHALL incluir nombre y ubicación del perfil cuando existan en cada usuario listado, manteniendo correo, rol, estado, organización y paginación.

#### Scenario: Usuario con perfil
- **WHEN** un administrador consulta una página de usuarios
- **THEN** cada fila con perfil incluye nombre y ubicación de ese perfil

#### Scenario: Usuario sin perfil
- **WHEN** el usuario aún no completó un perfil
- **THEN** nombre y ubicación son nulos y el correo permanece disponible

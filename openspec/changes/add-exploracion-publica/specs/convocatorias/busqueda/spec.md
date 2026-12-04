# Spec Delta

## ADDED Requirements

### Requirement: Explorar convocatorias sin sesión
El sistema SHALL permitir buscar convocatorias visibles y ver su detalle sin iniciar sesión. Un visitante sin sesión SHALL recibir la misma información pública que un voluntario. Las acciones (postular, recomendaciones, perfiles) SHALL seguir requiriendo sesión.

#### Scenario: Enlace compartido abierto sin cuenta
- **WHEN** un visitante sin sesión pide el detalle de una convocatoria visible
- **THEN** el sistema devuelve su información pública, igual que a un voluntario

#### Scenario: "Cerca de mí" según el perfil sin sesión
- **WHEN** un visitante sin sesión busca con `near=profile`
- **THEN** el sistema responde 400 con el código `PROFILE_LOCATION_MISSING`, porque no tiene distrito de perfil

#### Scenario: Token inválido
- **WHEN** la petición trae un token vencido o inválido
- **THEN** el sistema responde 401, para que el cliente renueve la sesión

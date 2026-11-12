# Spec Delta

## MODIFIED Requirements

### Requirement: Calcular completitud del perfil
El sistema SHALL considerar completo el perfil cuando tiene todos los campos llenos excepto foto de perfil, foto de banner, galería de fotos y CV.

El sistema SHALL calcular `isComplete` al leer el perfil y SHALL devolver `missingFields` con los campos necesarios faltantes.

#### Scenario: Perfil completo
- **WHEN** el voluntario tiene nombres, apellidos, documento, fecha de nacimiento, ubicación, habilidades, intereses, experiencia, bio y disponibilidad
- **THEN** el sistema devuelve `isComplete = true` y `missingFields = []`

#### Scenario: Perfil incompleto
- **WHEN** al voluntario le falta cualquier campo requerido para completitud
- **THEN** el sistema devuelve `isComplete = false` e informa los campos faltantes en `missingFields`

#### Scenario: Foto de perfil no afecta completitud
- **WHEN** el voluntario tiene todos los campos requeridos para completitud pero no tiene foto de perfil
- **THEN** el sistema devuelve `isComplete = true` y `missingFields` no incluye la foto de perfil

#### Scenario: Banner y galería no afectan completitud
- **WHEN** el voluntario tiene todos los campos requeridos para completitud pero no tiene banner ni galería
- **THEN** el sistema devuelve `isComplete = true`

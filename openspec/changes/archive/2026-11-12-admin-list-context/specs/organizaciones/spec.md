# Spec Delta

## ADDED Requirements

### Requirement: Contexto visual del listado administrativo de organizaciones
El sistema SHALL incluir ubicación y cantidad de convocatorias por organización en la página solicitada, manteniendo nombre, estado, gestores y paginación. Los gestores SHALL incluir nombre cuando exista perfil y estado de activación de cuenta o contraseña pendiente, sin revelar la contraseña.

#### Scenario: Organización con convocatorias
- **WHEN** un administrador consulta una página de organizaciones
- **THEN** cada fila incluye su ubicación registrada y el total real de sus convocatorias

# Spec Delta

## ADDED Requirements

### Requirement: Resumen administrativo de una organización
El sistema SHALL permitir que el administrador consulte la ubicación, los conteos de convocatorias y postulaciones recibidas, y las convocatorias recientes de una organización.

#### Scenario: Organización existente
- **WHEN** el administrador consulta `GET /admin/organizations/:id/overview`
- **THEN** el sistema devuelve datos reales de la organización y sus conteos, sin modificar registros

#### Scenario: Organización inexistente
- **WHEN** el identificador no corresponde a una organización
- **THEN** el sistema responde 404

#### Scenario: Otro rol
- **WHEN** un voluntario o gestor consulta el resumen administrativo
- **THEN** el sistema responde 403

# panel-admin Specification

## Purpose
TBD - created by archiving change admin-opportunity-detail. Update Purpose after archive.

## Requirements

### Requirement: Detalle administrativo de convocatoria
El sistema SHALL permitir al administrador consultar una convocatoria individual de cualquier estado por su identificador.

#### Scenario: Leer una convocatoria dada de baja
- **WHEN** el administrador solicita el detalle de una convocatoria dada de baja
- **THEN** la API devuelve sus datos y motivo de baja

#### Scenario: Acceso de otro rol
- **WHEN** un gestor o voluntario solicita este detalle
- **THEN** la API rechaza el acceso

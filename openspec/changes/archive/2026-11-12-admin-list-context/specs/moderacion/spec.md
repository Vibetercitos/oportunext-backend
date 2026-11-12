# Spec Delta

## ADDED Requirements

### Requirement: Contexto de convocatorias denunciadas para administración
El sistema SHALL incluir estado, organización, ubicación y fecha de publicación disponibles al listar convocatorias con denuncias pendientes. No SHALL incluir identidad de quien denunció.

#### Scenario: Convocatoria con denuncia pendiente
- **WHEN** el administrador consulta la bandeja de denuncias
- **THEN** cada grupo muestra su contexto público real y sus motivos pendientes

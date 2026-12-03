# Spec Delta

## ADDED Requirements

### Requirement: Marca en los correos
El sistema SHALL identificarse como oXtunity en el asunto y el texto de los correos que envía.

#### Scenario: Aviso de cambio de estado
- **WHEN** el worker envía el aviso de cambio de estado de una postulación
- **THEN** el asunto es «Tu postulación cambió de estado en oXtunity» y el texto invita a ingresar a oXtunity

#### Scenario: Correos de cuenta
- **WHEN** el sistema envía un enlace de primera contraseña o de recuperación
- **THEN** el asunto menciona oXtunity

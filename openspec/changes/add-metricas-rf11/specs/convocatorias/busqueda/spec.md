# Spec Delta

## ADDED Requirements

### Requirement: Confirmación de vista del detalle
La API SHALL aceptar la confirmación idempotente de que un detalle de oportunidad visible se mostró al visitante, con o sin sesión. SHALL NOT contar la búsqueda, precarga o petición fallida como vista.

#### Scenario: Detalle público mostrado
- **WHEN** un visitante sin sesión muestra el detalle y envía su confirmación con un `eventId` válido
- **THEN** el sistema registra una vista y responde correctamente sin exigir inicio de sesión

#### Scenario: Oportunidad no visible
- **WHEN** se intenta confirmar una vista de una oportunidad retirada o inexistente
- **THEN** el sistema no registra el evento

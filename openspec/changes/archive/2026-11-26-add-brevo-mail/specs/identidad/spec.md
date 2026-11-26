# Spec Delta

## ADDED Requirements

### Requirement: Enlaces de cuenta por el transporte de correo configurado
El sistema SHALL enviar los enlaces de primera contraseña y de recuperación por el mismo transporte de correo configurado para el resto del sistema (SMTP o proveedor con API HTTP), con el mismo contenido en ambos.

#### Scenario: Enlace de recuperación por el proveedor con API HTTP
- **WHEN** el transporte configurado es el proveedor con API HTTP y una persona con cuenta solicita recuperar la contraseña
- **THEN** el sistema le envía el enlace de recuperación por la API del proveedor y responde 202

#### Scenario: El proveedor falla al enviar el enlace
- **WHEN** el proveedor responde con un error al enviar un enlace de cuenta
- **THEN** el sistema registra la falla sin el destinatario ni el enlace, y la respuesta al usuario no cambia

# Spec Delta

## MODIFIED Requirements

### Requirement: Transporte de correo configurable
El sistema SHALL poder entregar los correos por SMTP o por un proveedor con API HTTP (Brevo o Resend), elegido por configuración, sin cambiar el contenido de los correos.

#### Scenario: Aviso enviado por el proveedor con API HTTP
- **WHEN** el transporte configurado es el proveedor con API HTTP y una postulación cambia de estado
- **THEN** el worker entrega el aviso al voluntario por la API del proveedor, con el mismo asunto y texto que por SMTP

#### Scenario: El proveedor rechaza el envío
- **WHEN** el proveedor responde con un error al enviar un aviso
- **THEN** el envío falla sin registrar el destinatario ni el contenido, y se reintenta como cualquier otra falla de entrega

#### Scenario: Falta la credencial del proveedor
- **WHEN** el sistema arranca con el transporte del proveedor con API HTTP y sin su clave de API
- **THEN** la validación del entorno falla y el sistema no arranca

#### Scenario: Remitente del dominio propio
- **WHEN** el transporte configurado es Resend
- **THEN** los correos salen desde la dirección de `MAIL_FROM` del dominio verificado y, si hay `MAIL_REPLY_TO`, las respuestas van a esa dirección

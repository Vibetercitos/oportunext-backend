# Proposal

## Why

Los correos del sistema (enlace de primera contraseña del gestor, recuperación de contraseña y avisos de cambio de estado de la postulación) solo se pueden enviar por SMTP. Railway bloquea el SMTP saliente en los planes Free, Trial y Hobby y recomienda usar un proveedor con API HTTPS. Sin correo, un gestor nuevo no puede definir su contraseña (paso 1 de la demo) y el voluntario no recibe los avisos (paso 7). El proyecto no tiene dominio propio, y Brevo es el proveedor gratuito que permite enviar a cualquier destinatario con un remitente verificado sin dominio (300 correos al día).

## What Changes

- Nuevo transporte de correo `brevo`, que envía por la API HTTP de Brevo (`POST https://api.brevo.com/v3/smtp/email`), además del SMTP actual.
- `MAIL_TRANSPORT` elige `smtp` (por defecto, sin cambios para desarrollo con Mailpit) o `brevo`. Con `brevo`, `BREVO_API_KEY` es obligatoria y las variables `SMTP_*` dejan de serlo; con `smtp`, `SMTP_HOST` sigue siendo obligatoria.
- El remitente sale de `MAIL_FROM` (`Nombre <correo>`); con Brevo, ese correo debe estar verificado como remitente en la cuenta.
- Los textos de cada correo pasan a un solo lugar por módulo, para que SMTP y Brevo envíen exactamente lo mismo.
- Si Brevo rechaza el envío, se lanza un error sin datos del destinatario: el worker de avisos reintenta como hoy, y el caso de uso de cuentas lo registra como hoy.

## Capabilities

### New Capabilities

### Modified Capabilities
- `notificaciones`: los avisos se pueden entregar por SMTP o por un proveedor con API HTTP, elegido por configuración.
- `identidad`: los enlaces de primera contraseña y de recuperación usan el mismo transporte configurable.

## Impact

- Módulo `identity`: nuevo adaptador `BrevoMailSender` detrás de `MailSenderPort`; los textos salen de `SmtpMailSender` a un archivo común.
- Módulo `notification`: nuevo adaptador `BrevoNotificationMail` detrás de `NotificationMailPort`; el worker elige el adaptador según `MAIL_TRANSPORT`. Es código de Alwin: se le avisa del cambio.
- `src/shared/infrastructure/brevo.ts`: cliente HTTP mínimo con `fetch` de Node, sin dependencias nuevas.
- Configuración: `MAIL_TRANSPORT` y `BREVO_API_KEY`; `.env.example` y `CI_CD.md`.
- Sin migraciones ni cambios en la API pública.
- Se prueba primero en local con una cuenta real de Brevo; el despliegue en Railway queda para quien lo administre.

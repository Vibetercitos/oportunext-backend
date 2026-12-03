# Proposal

## Why

El proyecto ya tiene dominio propio, `oxtunity.com`, verificado en Resend. Con Brevo el remitente era un correo personal verificado (sin dominio), lo que empeora la entrega (SPF/DKIM de otro dominio) y la imagen del producto. Resend permite enviar desde `no-reply@oxtunity.com` con SPF, DKIM y DMARC del dominio, por API HTTPS (Railway sigue bloqueando el SMTP saliente).

## What Changes

- Nuevo transporte de correo `resend`, que envía por la API HTTP de Resend (`POST https://api.resend.com/emails`), además de `smtp` y `brevo`.
- `MAIL_TRANSPORT` acepta `smtp` | `brevo` | `resend`. Con `resend`, `RESEND_API_KEY` es obligatoria y `MAIL_FROM` debe usar el dominio verificado.
- `MAIL_REPLY_TO` (opcional) define a dónde llegan las respuestas a los correos enviados por Resend.
- Los adaptadores HTTP dejan de ser propios de Brevo (`HttpMailSender`, `HttpNotificationMail`) y reciben cualquier cliente HTTP de correo; una fábrica elige el cliente según `MAIL_TRANSPORT`.
- Si Resend rechaza el envío, se lanza un error sin datos del destinatario, igual que con Brevo.

## Capabilities

### Modified Capabilities
- `notificaciones`: el transporte configurable admite Resend además de Brevo.

## Impact

- `src/shared/infrastructure/`: `http-mail.ts` (tipos comunes), `resend.ts` (cliente), `http-mail-client.factory.ts`.
- Módulos `identity` y `notification`: adaptadores renombrados, sin cambios de contenido de los correos.
- Configuración: `MAIL_TRANSPORT=resend`, `RESEND_API_KEY`, `MAIL_REPLY_TO`; `.env.example` y `CI_CD.md` (valores por entorno de Railway).
- Sin migraciones ni cambios en la API pública. Sin dependencias nuevas.

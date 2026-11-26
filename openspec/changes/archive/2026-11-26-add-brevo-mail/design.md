# Design

## Contexto

El correo ya está detrás de dos puertos: `MailSenderPort` (módulo `identity`, en el proceso de la API) y `NotificationMailPort` (módulo `notification`, en el worker). Cada uno tiene hoy un solo adaptador SMTP con nodemailer, y cada adaptador arma sus propios textos.

## Decisiones

### 1. Un adaptador Brevo por puerto, con un cliente común

`src/shared/infrastructure/brevo.ts` expone `BrevoClient.send({ to, subject, text, html?, headers? })`:

- `POST https://api.brevo.com/v3/smtp/email` con las cabeceras `api-key`, `content-type: application/json` y `accept: application/json`.
- Cuerpo: `sender` (nombre y correo de `MAIL_FROM`), `to: [{ email }]`, `subject`, `textContent`, `htmlContent` (si hay) y `headers`.
- Tiempo máximo de 10 segundos (`AbortSignal.timeout`).
- Respuesta distinta de 2xx: lanza `BrevoSendError` con el estado HTTP y el `code` de Brevo, **sin** el destinatario ni el contenido.

`BrevoMailSender` y `BrevoNotificationMail` solo arman el mensaje y llaman al cliente. Los casos de uso no cambian.

### 2. Textos en un solo lugar

- `identity/infrastructure/out/mail/account-emails.ts`: asunto, texto y HTML de los correos de primera contraseña y de recuperación, a partir del enlace.
- `notification/infrastructure/status-email.ts`: asunto y texto del aviso según el estado.

Los dos adaptadores (SMTP y Brevo) de cada módulo los usan.

### 3. Configuración

| Variable | `smtp` | `brevo` |
|---|---|---|
| `MAIL_TRANSPORT` | por defecto | `brevo` |
| `SMTP_HOST` | obligatoria | no se usa |
| `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` | como hoy | no se usan |
| `BREVO_API_KEY` | no se usa | obligatoria |
| `MAIL_FROM` | `Nombre <correo>` | `Nombre <correo>`, con el correo verificado en Brevo |

La validación del entorno falla si falta la variable obligatoria del transporte elegido. `MAIL_FROM` se interpreta como `Nombre <correo>`; si es solo un correo, el nombre queda vacío.

### 4. Un solo envío por cambio de estado

La garantía de un solo correo por cambio de estado ya la da la tabla `notification_deliveries` (se registra el envío y un reintento del mismo cambio no vuelve a enviar). El adaptador Brevo **no** manda el `messageId`: en la prueba con la cuenta real, enviarlo como cabecera `idempotencyKey` hizo que Brevo rechazara el correo con `400 out_of_range`.

### 5. Reintento real de un aviso fallido

La prueba con la cuenta real mostró que un aviso cuya entrega falla se perdía: el worker reclama la entrega insertando su fila en `notification_deliveries`, la marca con `failed_at` si el envío falla, y en el reintento `ON CONFLICT DO NOTHING` lo trataba como duplicado. `claim` pasa a actualizar la fila cuando tiene `failed_at` y no tiene `sent_at`; una entrega ya enviada, o en curso (sin `failed_at`), sigue sin poder reclamarse.

**Límite que queda:** si fallan los 5 intentos de la cola (unos dos minutos y medio con la espera creciente), el aviso queda fallido; la reconciliación solo vuelve a encolar avisos sin fila de entrega. Reintentarlos más tarde (por ejemplo, tras el corte diario de Brevo) queda como mejora.

## Riesgos

- **Remitente con dominio gratuito:** sin dominio autenticado, Brevo puede reescribir el remitente y los correos pueden caer en spam. Se acepta para el piloto; con dominio propio se autentica en Brevo sin cambiar código.
- **Cupo de 300 correos al día:** al superarlo, Brevo rechaza el envío; el worker reintenta con espera creciente.
- **Cuenta nueva:** Brevo exige verificar el teléfono de la cuenta antes de enviar y puede pedir autorizar la IP desde la que llega la primera llamada a la API.

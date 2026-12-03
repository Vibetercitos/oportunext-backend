## 1. Configuración

- [x] 1.1 `MAIL_TRANSPORT` acepta `resend`; `RESEND_API_KEY` obligatoria con `resend`; `MAIL_REPLY_TO` opcional
- [x] 1.2 Pruebas de la validación del entorno con Resend

## 2. Cliente de Resend

- [x] 2.1 `http-mail.ts` con `MailMessage`, `HttpMailClient` y `parseMailbox` comunes; `BrevoClient` implementa `HttpMailClient`
- [x] 2.2 `resend.ts`: `ResendClient.send` con `fetch`, `Authorization: Bearer`, `reply_to` opcional y `ResendSendError` sin datos del destinatario
- [x] 2.3 Pruebas con `fetch` simulado: cuerpo enviado, sin `reply_to`, rechazo y límite de envíos
- [x] 2.4 `createHttpMailClient` elige el cliente según `MAIL_TRANSPORT`, con prueba

## 3. Adaptadores

- [x] 3.1 `BrevoMailSender` → `HttpMailSender` y `BrevoNotificationMail` → `HttpNotificationMail`, sobre `HttpMailClient`
- [x] 3.2 `identity.module.ts` y `notification-worker.ts` usan la fábrica

## 4. Documentación y verificación

- [x] 4.1 `.env.example` y `CI_CD.md` (variables por entorno)
- [x] 4.2 `npm run lint`, `npm run build` y pruebas unitarias
- [ ] 4.3 Configurar `MAIL_TRANSPORT=resend`, `RESEND_API_KEY` y `MAIL_FROM` en `backend` y `notification-worker` de los entornos `development` y `production` de Railway
- [ ] 4.4 Prueba real en `development`: recuperación de contraseña y aviso de cambio de estado entregados (registro de Resend: "Delivered")

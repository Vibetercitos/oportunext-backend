## 1. Configuración

- [x] 1.1 `MAIL_TRANSPORT` (`smtp` | `brevo`, por defecto `smtp`) y `BREVO_API_KEY` en `env.ts`; `SMTP_HOST` obligatoria solo con `smtp`, `BREVO_API_KEY` obligatoria con `brevo`
- [x] 1.2 Pruebas de la validación del entorno para los dos transportes
- [x] 1.3 Interpretar `MAIL_FROM` como `Nombre <correo>`, con pruebas

## 2. Cliente de Brevo

- [x] 2.1 `src/shared/infrastructure/brevo.ts`: `BrevoClient.send` con `fetch`, cabecera `api-key`, tiempo máximo y `BrevoSendError` sin datos del destinatario
- [x] 2.2 Pruebas con `fetch` simulado: cuerpo enviado, error de Brevo, límite de envíos

## 3. Correos de cuenta (identity)

- [x] 3.1 Mover los textos de `SmtpMailSender` a `account-emails.ts`
- [x] 3.2 `BrevoMailSender` detrás de `MailSenderPort`, registrado según `MAIL_TRANSPORT`
- [x] 3.3 Pruebas del adaptador

## 4. Avisos de cambio de estado (notification)

- [x] 4.1 Mover los textos de `SmtpNotificationMail` a `status-email.ts`
- [x] 4.2 `BrevoNotificationMail` detrás de `NotificationMailPort`, sin cabecera `idempotencyKey` (Brevo la rechaza con `400 out_of_range`); el worker elige según `MAIL_TRANSPORT`
- [x] 4.3 Pruebas del adaptador
- [x] 4.4 Reintento real de un aviso fallido: `claim` permite volver a reclamar una entrega con `failed_at` y sin `sent_at` (antes `ON CONFLICT DO NOTHING` la descartaba como duplicada y el aviso se perdía); e2e que falla antes del arreglo y pasa después

## 5. Documentación y verificación

- [x] 5.1 `.env.example` y `CI_CD.md`
- [x] 5.2 `npm run lint`, `npm run build`, pruebas unitarias y e2e (contra `oportunext_test`)
- [x] 5.3 Prueba en local con la cuenta real de Brevo: recuperación de contraseña, primera contraseña de un gestor nuevo y aviso de cambio de estado, entregados a un correo real (registro de Brevo: "Entregado")
- [x] 5.4 Despliegue: servicios `Redis` y `notification-worker` en Railway (variables por referencia a `backend`) y paso del worker en `cd.yml`

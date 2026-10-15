# Tasks

## 1. Dominio y puertos

- [x] 1.1 Definir `NotificationRepositoryPort` (idempotencia) y `NotificationMailPort`

## 2. Casos de uso (con tests de dominio)

- [x] 2.1 Caso de uso `ProcessStatusNotification`, con pruebas de envío, deduplicación y fallo SMTP

## 3. Persistencia (TypeORM)

- [x] 3.1 Entidades `NotificationOutboxOrmEntity` y `NotificationDeliveryOrmEntity`, con clave única `idempotency_key`, y adaptador TypeORM
- [x] 3.2 Migración `AddNotifications`: `migration:run` y `migration:revert` verificados en una base PostgreSQL temporal aislada; ambas tablas desaparecen tras el rollback

## 4. Adaptadores de salida

- [x] 4.1 Adaptador SMTP `SmtpNotificationMail`; envío real verificado con Mailpit (destinatario, asunto y texto para estado aceptado)

## 5. Adaptadores de entrada (Worker)

- [x] 5.1 Worker BullMQ que despacha el outbox transaccional y procesa el evento, con backoff y reconciliación tras pérdida de Redis

## 6. Verificación de extremo a extremo

- [x] 6.1 Test e2e: cambio de estado → outbox → Redis → envío mediante `NotificationMailPort`; pasó localmente con `REDIS_URL` configurado (se omite sin Redis)
- [x] 6.2 Test e2e: reprocesar el evento con otro job no produce un segundo correo

## Workflow follow-up

- Archivar el change una vez revisado e implementado.
- Depende de `postulaciones` implementado primero (es quien emite el evento que este módulo consume).

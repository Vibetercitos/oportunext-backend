# Tasks

## 1. Dominio y puertos

- [ ] 1.1 Definir los puertos `NotificacionRepositoryPort` (idempotencia) y `MailSenderPort` (reutilizable del diseño de `identidad` si ya existe, o definido acá si se implementa antes)

## 2. Casos de uso (con tests de dominio)

- [ ] 2.1 Caso de uso "Procesar cambio de estado de postulación" (inserta la fila de idempotencia, si tiene éxito envía el correo) y verificar con tests unitarios "cambio de estado notificado" y "reintento de procesamiento no duplica el correo"

## 3. Persistencia (TypeORM)

- [ ] 3.1 Entidad TypeORM `NotificacionEnviadaOrmEntity` con índice único en `idempotency_key` implementando `NotificacionRepositoryPort`
- [ ] 3.2 Migración TypeORM para la tabla `notificaciones_enviadas` (`npm run migration:generate -- src/migrations/AddNotificaciones`) y verificar con `npm run migration:run` + `npm run migration:revert`

## 4. Adaptadores de salida

- [ ] 4.1 Adaptador de envío de correo (proveedor por definir) implementando `MailSenderPort`, y verificar con test unitario que arma el contenido correcto por estado notificado

## 5. Adaptadores de entrada (Worker)

- [ ] 5.1 Listener BullMQ que escucha el evento `PostulacionCambioEstado` encolado por `postulaciones` y ejecuta el caso de uso del punto 2.1, con reintento con backoff configurado en la cola

## 6. Verificación de extremo a extremo

- [ ] 6.1 Test e2e: cambio de estado de una postulación → se encola y se envía un correo, y verificar que pasa en CI (`npm run test:e2e`)
- [ ] 6.2 Test e2e: forzar el reprocesamiento del mismo job → no se envía un segundo correo, y verificar que pasa en CI

## Workflow follow-up

- Archivar el change una vez revisado e implementado.
- Depende de `postulaciones` implementado primero (es quien emite el evento que este módulo consume).

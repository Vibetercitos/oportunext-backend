# Tasks

## 1. Clock en la ingesta

- [x] 1.1 `IngestOpportunities` recibe `Clock` por constructor y usa `clock.now()`
- [x] 1.2 El cron de la ingesta pasa `new SystemClock()`
- [x] 1.3 La prueba del caso de uso usa un `Clock` fijo

## 2. Verificación

- [x] 2.1 `npm run lint`, `npm run build`, `npm run lint:arch` y las pruebas de `src/modules/ingestion` y `src/architecture.spec.ts` en verde en local
- [ ] 2.2 CI del PR en verde, y la revisión automática de arquitectura (`arch-review.yml`) comenta en el PR

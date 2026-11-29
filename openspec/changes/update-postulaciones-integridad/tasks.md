# Tasks

## 1. Migración

- [x] 1.1 Migración `HardenApplications`: comprobar huérfanas y estados desconocidos (error claro si hay), crear el enum `application_status`, convertir `status` y agregar `FK_applications_opportunity` y `FK_applications_volunteer`; `down` revierte a `varchar(30)` sin FK; verificar con `migration:run` y `migration:revert` en la base local
- [x] 1.2 `ApplicationOrmEntity`: `status` como enum `application_status` y relaciones `ManyToOne` de solo integridad; verificar que `migration:generate` no detecta diferencias

## 2. Pruebas

- [x] 2.1 e2e de persistencia: un estado inválido y una convocatoria inexistente fallan en la base; borrar una convocatoria con postulaciones falla
- [x] 2.2 `npm run lint`, `npm run build`, `npm test` y `npm run test:e2e` en verde

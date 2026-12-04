# Proposal

## Why

La tabla `applications` no protege su propia integridad: `opportunity_id` y `volunteer_id` no tienen FK y `status` es un `varchar(30)` que solo valida el dominio. Una postulación puede quedar apuntando a una convocatoria o a un usuario que no existe, y un estado mal escrito (por un script, una migración o un adaptador nuevo) se guarda sin error. Es el primer paso del plan de corrección de datos (`oportunext-arquitectura/docs/investigacion/plan-correccion-datos.md`, C0), antes de sumarle columnas nuevas a la postulación.

## What Changes

- FK `opportunity_id → opportunities(id)` y `volunteer_id → users(id)`, ambas `ON DELETE RESTRICT`: no se puede borrar una convocatoria ni un usuario que tengan postulaciones (hoy tampoco se borran; se dan de baja o se desactivan).
- `status` pasa a ser el enum de PostgreSQL `application_status` (`submitted`, `in_review`, `accepted`, `rejected`, `withdrawn`).
- La migración se detiene con un error claro si encuentra postulaciones huérfanas o con un estado desconocido, en lugar de borrarlas.
- Sin cambios en la API ni en el comportamiento.

## Capabilities

### New Capabilities

### Modified Capabilities
- `postulaciones`: se agrega el requisito de integridad de los datos guardados.

## Impact

- Base de datos: migración `HardenApplications`.
- Módulo `application`: `ApplicationOrmEntity` declara el enum y las relaciones (solo para la integridad; el módulo sigue sin escribir `opportunities` ni `users`).
- Pruebas: e2e de persistencia que comprueba que la base rechaza un estado inválido y una convocatoria inexistente.

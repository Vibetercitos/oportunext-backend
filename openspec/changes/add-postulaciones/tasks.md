# Tasks

## 1. Dominio y puertos

- [x] 1.1 Crear entidad de dominio `Application` con sus transiciones de estado válidas y verificar con test unitario una transición inválida
- [x] 1.2 Definir `ApplicationRepositoryPort`, `ProfileLookupPort`, `OpportunityPort`, `ApplicationCountPort` y `EventEmitterPort` con nombres en inglés

## 2. Casos de uso (con tests de dominio)

- [x] 2.1 Caso de uso "Postular" (valida perfil completo, convocatoria publicada y vigente, organización activa y ausencia de duplicado), incluido UUID inexistente
- [x] 2.2 Caso de uso "Ver mis postulaciones" con prueba unitaria y e2e
- [x] 2.3 Caso de uso "Retirar postulación" y pruebas de transición válida e inválida
- [x] 2.4 Casos de uso para listar postulantes y obtener URL firmada de CV, comprobando propiedad con `OpportunityPort` y registrando acceso o denegación en `AuditLogPort`
- [x] 2.5 Caso de uso "Cambiar estado de postulación" (publica el evento `PostulacionCambioEstado`) y prueba de autorización por organización

## 3. Persistencia (TypeORM)

- [x] 3.1 Modelo `ApplicationOrmEntity` con índice único `(opportunity_id, volunteer_id)`, mapper y repositorio adaptador que implementa `ApplicationRepositoryPort`
- [x] 3.2 Verificar reversión de la migración de `applications` con `npm run migration:revert` en una base temporal aislada; la tabla desaparece tras el rollback

## 4. Adaptadores de salida

- [x] 4.1 `ProfileModuleAdapter` implementando `ProfileLookupPort` sobre el puerto público de `perfiles`
- [x] 4.2 `EventEmitterAdapter` implementando `EventEmitterPort`, con captura de evento en e2e

## 5. Adaptadores de entrada (HTTP)

- [x] 5.1 `ApplicationController` con las rutas en inglés de `design.md`, validación y guards de rol
- [x] 5.2 Listado propio con resumen de convocatoria y `ApplicationCountPort` por lote para "Mis convocatorias"

## 6. Verificación de extremo a extremo

- [x] 6.1 Test e2e local: voluntario postula y aparece en "mis postulaciones" como *enviada*
- [x] 6.2 Test e2e local: dos postulaciones simultáneas del mismo voluntario a la misma convocatoria; la segunda falla por el índice único
- [x] 6.3 Test e2e local: gestor cambia el estado y se captura `PostulacionCambioEstado`

## Integración con convocatorias

- [x] Sustituir `UnavailableOpportunityAdapter` por un adaptador del puerto público de convocatorias y ejecutar el flujo e2e con convocatorias reales.
- [x] Consumir `ApplicationCountPort` en el listado de convocatorias del gestor para mostrar total y pendientes de revisión.

## Integración con notificaciones

- [x] Conectar `PostulacionCambioEstado` con `add-notificaciones`: escritura transaccional en outbox y consumidor BullMQ/SMTP separado.

## Workflow follow-up

- Archivar el change una vez revisado e implementado.
- Depende de `perfiles` y `convocatorias/publicacion` implementados primero.

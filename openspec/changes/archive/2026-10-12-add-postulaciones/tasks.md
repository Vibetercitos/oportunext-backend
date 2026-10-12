# Tasks

## 1. Dominio y puertos

- [ ] 1.1 Crear entidad de dominio `Postulacion` con sus transiciones de estado válidas (enviada → en_revision → aceptada/rechazada; enviada/en_revision → retirada) y verificar con test unitario que una transición inválida (ej. retirar una aceptada) lanza error de dominio
- [ ] 1.2 Definir los puertos `PostulacionRepositoryPort`, `PerfilLookupPort` (puerto público de `perfiles`) y `EventEmitterPort`

## 2. Casos de uso (con tests de dominio)

- [ ] 2.1 Caso de uso "Postular" (valida perfil completo, convocatoria vigente, sin duplicado) y verificar con tests unitarios "postulación exitosa", "perfil incompleto", "postulación duplicada"
- [ ] 2.2 Caso de uso "Ver mis postulaciones" y verificar con test unitario "ver mis postulaciones"
- [ ] 2.3 Caso de uso "Retirar postulación" y verificar con tests unitarios "retiro exitoso" y "retiro de una postulación ya resuelta"
- [ ] 2.4 Caso de uso "Ver postulantes de una convocatoria" (solo el gestor dueño, vía `PerfilLookupPort`) y verificar con tests unitarios "gestor ve un postulante de su organización" y "gestor intenta ver un perfil no autorizado" (incluye que quede auditado)
- [ ] 2.5 Caso de uso "Cambiar estado de postulación" (publica el evento `PostulacionCambioEstado`) y verificar con tests unitarios "gestor cambia el estado" y "gestor intenta cambiar el estado de una postulación ajena"

## 3. Persistencia (TypeORM)

- [ ] 3.1 Entidad TypeORM `PostulacionOrmEntity` con índice único `(convocatoria_id, voluntario_id)` implementando `PostulacionRepositoryPort`
- [ ] 3.2 Migración TypeORM para la tabla `postulaciones` (`npm run migration:generate -- src/migrations/AddPostulaciones`) y verificar con `npm run migration:run` + `npm run migration:revert` que el índice único queda aplicado

## 4. Adaptadores de salida

- [ ] 4.1 `PerfilesModuleAdapter` implementando `PerfilLookupPort` sobre el puerto público de `perfiles`
- [ ] 4.2 `EventEmitterAdapter` (NestJS `EventEmitter2` o similar) implementando `EventEmitterPort`, y verificar con test unitario que el evento se emite con el `postulacionId` y los estados anterior/nuevo

## 5. Adaptadores de entrada (HTTP)

- [ ] 5.1 `PostulacionController`: `POST /convocatorias/:id/postulaciones`, `GET /postulaciones/mias`, `PATCH /postulaciones/:id/retirar`, `GET /convocatorias/:id/postulantes`, `PATCH /postulaciones/:id/estado`, con los guards de rol correspondientes (`voluntario` o `gestor` según el endpoint)

## 6. Verificación de extremo a extremo

- [ ] 6.1 Test e2e: voluntario postula → aparece en "mis postulaciones" como *enviada*, y verificar que pasa en CI (`npm run test:e2e`)
- [ ] 6.2 Test e2e: dos postulaciones simultáneas del mismo voluntario a la misma convocatoria → la segunda falla por el índice único, y verificar que pasa en CI
- [ ] 6.3 Test e2e: gestor cambia el estado → se emite el evento `PostulacionCambioEstado` (capturado con un listener de prueba), y verificar que pasa en CI

## Workflow follow-up

- Archivar el change una vez revisado e implementado.
- Depende de `perfiles` y `convocatorias/publicacion` implementados primero.

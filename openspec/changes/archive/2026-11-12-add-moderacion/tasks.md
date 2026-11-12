# Tasks

## 1. Dominio y puertos

- [x] 1.1 Crear entidad de dominio `Report` con sus transiciones de estado (pending → dismissed/upheld) y verificar con test unitario que una transición inválida lanza error de dominio
- [x] 1.2 Definir los puertos `ReportRepositoryPort` y `OpportunityRemovalPort` (puerto público de `convocatorias/publicacion`) como clases abstractas en `application/ports`

## 2. Casos de uso (con tests de dominio)

- [x] 2.1 Caso de uso "Denunciar convocatoria" (motivo válido, sin duplicado por voluntario, no cambia el estado de la convocatoria) y verificar con tests unitarios "denuncia exitosa", "denuncia repetida" y "varias denuncias pendientes"
- [x] 2.2 Caso de uso "Ver denuncias pendientes" (agrupadas por convocatoria, sin exponer quién denunció) y verificar con test unitario "ver denuncias pendientes"
- [x] 2.3 Caso de uso "Resolver denuncia" (desestimar/confirmar, llama a `ConvocatoriaBajaPort` si confirma) y verificar con tests unitarios "denuncia desestimada" y "denuncia confirmada"
- [x] 2.4 Caso de uso "Baja directa del administrador" (sin denuncia, registra `origen = administrador`) y verificar con test unitario "baja directa"

## 3. Persistencia (TypeORM)

- [x] 3.1 Modelo ORM `report.orm.entity.ts` con índice único `(convocatoria_id, voluntario_id)` y repositorio adaptador con mapper que implementa `ReportRepositoryPort`
- [x] 3.2 Migración TypeORM para la tabla `denuncias` (creada como `AddModerationReports1792060000000`) y verificar con `npm run migration:run` + `npm run migration:revert`

## 4. Adaptadores de salida

- [x] 4.1 `OpportunityModuleAdapter` implementando `OpportunityRemovalPort` sobre el puerto público de `convocatorias/publicacion`

## 5. Adaptadores de entrada (HTTP)

- [x] 5.1 Controladores: `POST /opportunities/:id/reports` (rol `volunteer`), `GET /admin/reports`, `PATCH /admin/reports/:id/resolve` y `PATCH /admin/opportunities/:id/removal` (rol `admin`)

> Los e2e de moderación pasaron en una base temporal aislada dentro del Postgres de Railway development (3/3). La suite e2e completa pasó 117/117 pruebas en local con Postgres y Redis temporales. Sobre el proxy remoto de Railway pasó 116 pruebas, con una omisión condicionada al entorno, al ampliar los límites de tiempo. El usuario confirmó haber revisado los logs de GitHub sin encontrar fallos en CI.

## 6. Verificación de extremo a extremo

- [x] 6.1 Test e2e: 3 voluntarios denuncian la misma convocatoria → sigue apareciendo en la búsqueda, y verificar que pasa en CI (`npm run test:e2e`)
- [x] 6.2 Test e2e: administrador confirma una denuncia → la convocatoria queda *dada de baja* con `origen = denuncia`, y verificar que pasa en CI
- [x] 6.3 Test e2e: administrador da de baja directamente sin denuncia → `origen = administrador`, y verificar que pasa en CI (escrita en `opportunity-flows.e2e-spec.ts`)

## Workflow follow-up

- Archivar el change una vez revisado e implementado.
- Depende de `convocatorias/publicacion` e `identidad` implementados primero.

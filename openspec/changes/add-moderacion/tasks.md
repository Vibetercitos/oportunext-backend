# Tasks

## 1. Dominio y puertos

- [ ] 1.1 Crear entidad de dominio `Denuncia` con sus transiciones de estado (pendiente → desestimada/confirmada) y verificar con test unitario que una transición inválida lanza error de dominio
- [ ] 1.2 Definir los puertos `DenunciaRepositoryPort` y `ConvocatoriaBajaPort` (puerto público de `convocatorias/publicacion`)

## 2. Casos de uso (con tests de dominio)

- [ ] 2.1 Caso de uso "Denunciar convocatoria" (motivo válido, sin duplicado por voluntario) y verificar con tests unitarios "denuncia exitosa" y "denuncia repetida"
- [ ] 2.2 Caso de uso "Ver denuncias pendientes" (agrupadas por convocatoria, sin exponer quién denunció) y verificar con test unitario "ver denuncias pendientes"
- [ ] 2.3 Caso de uso "Resolver denuncia" (desestimar/confirmar, llama a `ConvocatoriaBajaPort` si confirma) y verificar con tests unitarios "denuncia desestimada" y "denuncia confirmada"
- [ ] 2.4 Caso de uso "Ocultar por denuncias acumuladas" (dispara al llegar a 3 pendientes, dentro de la misma transacción de inserción) y verificar con test unitario "tercera denuncia pendiente"
- [ ] 2.5 Caso de uso "Baja directa del administrador" (sin denuncia, registra `origen = administrador`) y verificar con test unitario "baja directa"

## 3. Persistencia (TypeORM)

- [ ] 3.1 Entidad TypeORM `DenunciaOrmEntity` con índice único `(convocatoria_id, voluntario_id)` implementando `DenunciaRepositoryPort`
- [ ] 3.2 Migración TypeORM para la tabla `denuncias` (`npm run migration:generate -- src/migrations/AddModeracion`) y verificar con `npm run migration:run` + `npm run migration:revert`

## 4. Adaptadores de salida

- [ ] 4.1 `ConvocatoriasModuleAdapter` implementando `ConvocatoriaBajaPort` sobre el puerto público de `convocatorias/publicacion`

## 5. Adaptadores de entrada (HTTP)

- [ ] 5.1 `ModeracionController`: `POST /convocatorias/:id/denuncias` (rol `voluntario`), `GET /admin/denuncias`, `PATCH /admin/denuncias/:id/resolver`, `PATCH /admin/convocatorias/:id/dar-de-baja` (rol `administrador`)

## 6. Verificación de extremo a extremo

- [ ] 6.1 Test e2e: 3 voluntarios denuncian la misma convocatoria → queda oculta automáticamente, y verificar que pasa en CI (`npm run test:e2e`)
- [ ] 6.2 Test e2e: administrador confirma una denuncia → la convocatoria queda *dada de baja* con `origen = denuncia`, y verificar que pasa en CI
- [ ] 6.3 Test e2e: administrador da de baja directamente sin denuncia → `origen = administrador`, y verificar que pasa en CI

## Workflow follow-up

- Archivar el change una vez revisado e implementado.
- Depende de `convocatorias/publicacion` e `identidad` implementados primero.

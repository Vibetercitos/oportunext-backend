# Tasks

## 1. Identidad

- [x] 1.1 Migración `MoveNamesToUsers`: columnas `first_name` y `last_name` en `users`, copia desde `profiles`, `profiles.first_name` y `last_name` nulos; `down` rellena el perfil desde la cuenta y restaura `NOT NULL`; verificar `migration:run` y `migration:revert`
- [x] 1.2 `PersonName` en el dominio y `User` con nombres (`registerVolunteer`, `createManager`, `createAdmin`, `rename`, `needsName`); pruebas de dominio
- [x] 1.3 `RegisterVolunteer`, `CreateOrganization` y `SeedFirstAdmin` con nombres; esquemas zod; pruebas unitarias
- [x] 1.4 `SessionUser` con `firstName`, `lastName` y `needsName`; servicio exportado `AccountNames`; `RenameOwnAccount` y `PATCH /auth/me`
- [x] 1.5 Listados y resúmenes del administrador con el nombre de la cuenta

## 2. Perfil

- [x] 2.1 Dominio: nombres de solo lectura (`setAccountName`), fuera de `ProfileUpsertInput`; repositorio que lee la relación `user`
- [x] 2.2 `SaveOwnProfile` y `GetOwnProfile` con `AccountNames`; `saveProfileSchema` con nombres opcionales (ambos o ninguno)

## 3. Verificación

- [x] 3.1 e2e: registro sin nombres (400), sesión con nombres, `PATCH /auth/me`, gestor con nombre en el panel, `PUT /perfil` sin nombres y con nombres
- [x] 3.2 `npm run lint`, `npm run build`, `npm test` y `npm run test:e2e` en verde

# Tasks

## 1. Dominio y puertos

- [x] 1.1 Extender `Organization` (dominio) con `description`, `category`, `department`/`province`/`district`, `logoKey`, `galleryKeys`, `socialLinks`, y un método `updateProfile(input)` con validaciones (longitudes, formato de enlaces) sin bloquear si vienen vacíos
- [x] 1.2 Definir `OrganizationFileStoragePort` (mismo contrato que `ProfileFileStoragePort`) y un `OrganizationOpportunitiesPort` de solo lectura (lista de convocatorias publicadas por `organizationId`) como puertos de dominio

## 2. Casos de uso (con tests de dominio)

- [x] 2.1 Caso de uso "Editar perfil de organización" (usa `actor.orgId`, rechaza si no coincide con la organización objetivo) y verificar con tests unitarios "guardar el perfil" y "gestor intenta editar otra organización"
- [x] 2.2 Caso de uso "Subir logo/galería" (URL prefirmada + confirmar, mismo patrón que `perfiles`) y verificar con tests unitarios "subir logo", "agregar imagen a galería", "formato no soportado"
- [x] 2.3 Caso de uso "Ver perfil de organización" (combina `Organization` + lista de convocatorias publicadas vía `OrganizationOpportunitiesPort`) y verificar con tests unitarios "ver un perfil completo" y "ver un perfil sin completar"

## 3. Persistencia (TypeORM)

- [x] 3.1 Extender `OrganizationOrmEntity` con las columnas nuevas y el mapper (`identity.mappers.ts`)
- [x] 3.2 Migración TypeORM para las columnas nuevas (`npm run migration:generate -- src/migrations/AddOrganizationProfile`) y verificar con `migration:run` + `migration:revert`

## 4. Adaptadores de salida

- [x] 4.1 `S3OrganizationFileStorage` implementando `OrganizationFileStoragePort` (prefijo `organizations/{organizationId}/...`, mismo bucket que `perfiles`) + `InMemoryOrganizationFileStorage` para `PROFILE_STORAGE_DRIVER=memory`
- [x] 4.2 Adaptador de `OrganizationOpportunitiesPort` que hoy devuelve lista vacía (no depende de `convocatorias/publicacion`, que todavía no existe) — reemplazar cuando esa capability se implemente

## 5. Adaptadores de entrada (HTTP)

- [x] 5.1 `OrganizationProfileController`: `GET /organizaciones/:id` (cualquier rol autenticado), `PUT /organizaciones/:id`, `POST /organizaciones/:id/imagenes/upload-url`, `POST /organizaciones/:id/imagenes/logo/confirmar`, `POST /organizaciones/:id/imagenes/galeria/confirmar` (rol `manager`, rechaza con 403 si `:id` no es `actor.orgId`). Se usa `:id` explícito en vez de una ruta implícita "mi-organizacion" para que el caso "gestor intenta editar otra organización" sea alcanzable por HTTP, simétrico al `GET`.

## 6. Verificación de extremo a extremo

- [x] 6.1 Test e2e: gestor edita el perfil de su organización → un voluntario lo ve con los datos completos, y verificar que pasa en CI
- [x] 6.2 Test e2e: gestor intenta editar otra organización → 403, y verificar que pasa en CI
- [x] 6.3 Test e2e: subir y confirmar un logo → queda como vigente, y verificar que pasa en CI

## Workflow follow-up

- Archivar el change una vez revisado e implementado.
- Reemplazar el adaptador vacío de `OrganizationOpportunitiesPort` cuando `convocatorias/publicacion` esté implementado.

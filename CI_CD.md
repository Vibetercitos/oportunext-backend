# CI/CD — oportunext-backend

## Resumen

Pipeline basado en GitHub Actions, definido en [`.github/workflows/`](./.github/workflows). Repo independiente — `oportunext-frontend` vive en su propio repositorio.

## CI — `ci.yml`

Se ejecuta en cada push y pull request hacia `main` o `develop`.

1. Levanta un contenedor de servicio **PostgreSQL 16** (efímero, solo para el job)
2. Checkout del código
3. Setup de Node con la versión de `.nvmrc` (24) y cache de npm
4. `npm ci`
5. `npm run lint`
6. `npm run test` — tests unitarios (Vitest)
7. `npm run test:e2e` — tests end-to-end contra la base de datos del job
8. `npm run build` — compilación con Nest

Job adicional `docker-build`: construye la imagen Docker (`Dockerfile`) para validar que el contenedor de producción compila correctamente. Se ejecuta solo si el job anterior pasa.

## CD — `cd.yml`

Se ejecuta en cada push a `main`.

1. Build y push de la imagen Docker a GitHub Container Registry (`ghcr.io`), etiquetada con `latest` y el SHA del commit.
2. Job `migrate` — corre `npm run migration:run` contra la base de datos de producción, usando los secretos de conexión del environment. Se ejecuta **antes** del deploy y el pipeline se detiene si falla (nunca se despliega código nuevo sobre un esquema a medio migrar).
   Después corre `npm run seed:admin`, que crea el primer administrador con `ADMIN_EMAIL` y `ADMIN_PASSWORD` si todavía no existe ninguno; si ya existe, no cambia nada.
3. Job `deploy` (placeholder) — reemplazar según el destino real:
   - **VPS/servidor propio**: SSH + `docker compose pull && docker compose up -d`.
   - **Kubernetes**: `kubectl set image` o un paso de Helm/ArgoCD.
   - **Render / Railway / Fly.io**: usar su CLI o integración por webhook.

## Sistema de migraciones

`synchronize` de TypeORM está **desactivado siempre**, incluso en desarrollo (`src/app.module.ts`). El esquema de base de datos solo cambia a través de migraciones versionadas en `src/migrations/`, nunca por auto-sync desde las entidades. Esto evita el problema clásico de "funciona en mi máquina pero no en producción" por drift de esquema.

Toda la configuración vive en [`src/database/data-source.ts`](./src/database/data-source.ts), que es la única fuente de verdad tanto para la app (vía `TypeOrmModule.forRootAsync` en `app.module.ts`) como para la CLI de TypeORM.

### Flujo de trabajo

```bash
# 1. Crear/modificar una entidad en src/**/*.entity.ts

# 2. Generar la migración comparando entidades vs. base de datos actual
#    (requiere tener Postgres corriendo y .env configurado)
npm run migration:generate -- src/migrations/NombreDescriptivo

# 3. Revisar el SQL generado en src/migrations/<timestamp>-NombreDescriptivo.ts
#    antes de commitear — TypeORM genera el diff pero no es infalible

# 4. Aplicar la migración localmente
npm run migration:run

# 5. Commitear el archivo de migración junto con el cambio de entidad
```

Comandos disponibles (`package.json`):

| Comando | Qué hace |
|---|---|
| `npm run migration:generate -- src/migrations/Nombre` | Genera una migración comparando entidades con el esquema actual |
| `npm run migration:create -- src/migrations/Nombre` | Crea una migración vacía (para SQL manual / seeds) |
| `npm run migration:run` | Aplica todas las migraciones pendientes |
| `npm run migration:revert` | Revierte la última migración aplicada |
| `npm run migration:show` | Lista migraciones y si ya se ejecutaron |

### Reglas para no tener problemas

- **Nunca editar una migración ya mergeada/desplegada.** Si el esquema está mal, se crea una migración nueva que corrige el anterior.
- **Una migración por PR/feature**, no acumular varios cambios de esquema no relacionados en un solo archivo.
- **Revisar siempre el SQL generado** — `migration:generate` puede proponer un `DROP COLUMN` si renombraste una columna en la entidad; en ese caso hay que editar la migración a mano para usar `RENAME COLUMN` y no perder datos.
- **`migrationsRun` en la app está controlado por `DB_MIGRATIONS_RUN`** (por defecto `false`). En producción con múltiples instancias, correr las migraciones como paso explícito del deploy (ya configurado en `cd.yml`) en vez de dejar que cada instancia las corra al bootear — evita condiciones de carrera entre instancias arrancando en paralelo.

## Variables y secretos necesarios

Definir en *Settings → Environments → production* del repo de GitHub:

| Secreto | Descripción |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_NAME` | Conexión a la base de datos de producción (usados por el job `migrate` y por la app en runtime) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Primer administrador, creado por `npm run seed:admin` en el job `migrate` (contraseña de al menos 10 caracteres) |
| *(según destino de deploy)* | Credenciales SSH / kubeconfig / token del proveedor |

La API además necesita en runtime las variables de `.env.example`: `JWT_SECRET` (al menos 32 caracteres), `CONSENT_VERSION`, `FRONTEND_URL`, `CORS_ORIGIN`, `TRUST_PROXY=true` detrás del proxy de Railway, y las de SMTP (`SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`).

`GITHUB_TOKEN` para `ghcr.io` ya lo provee GitHub Actions automáticamente.

## Local / Docker Compose

- `docker-compose.dev.yml`: levanta Postgres y Mailpit (recibe los correos de desarrollo, interfaz en http://localhost:8025), para desarrollar el Nest app con `npm run start:dev` en el host.
- `docker-compose.yml`: levanta Postgres + API en contenedores, pensado como referencia de producción/staging local.

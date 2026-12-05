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

### Control de arquitectura (ADR-022)

- **Bloquean el PR** (dentro de `ci.yml`):
  - `npm run lint:arch` (dependency-cruiser): imports entre capas y módulos. Cada mensaje incluye la corrección.
  - `src/architecture.spec.ts` (dentro de `npm run test`): dominio sin frameworks y SQL que escribe en tablas de otro módulo.
- **Comenta sin bloquear** (`arch-review.yml`, *Arquitectura (LLM)*): en cada PR a `develop` o `main` que toca `src/` o `test/`, Claude sigue `.claude/commands/arch-review.md` sobre el diff.
  - Deja comentarios en las líneas con violaciones y un resumen que se actualiza en cada push.
  - El autor corrige (con Claude Code) y el siguiente push vuelve a revisar.
  - La action toma `.claude/` de la rama base, así que los cambios al comando rigen después de fusionarse.
- **Requisitos de `arch-review.yml`** (una vez, admin del repo):
  1. Instalar la [Claude GitHub App](https://github.com/apps/claude) en el repo.
  2. Crear el secret de repositorio `CLAUDE_CODE_OAUTH_TOKEN` con el token de `claude setup-token` (suscripción de Claude, sin costo por uso).
  - Sin el secret, el job termina en verde con un aviso.

## CD — `cd.yml`

Se ejecuta en cada push a `main`. Despliega a **Railway** (proyecto `oportunext-backend`, servicio `backend`, único entorno de desarrollo compartido por el equipo).

El único paso es `railway up --service backend --ci` — sube el código y lo construye con el `Dockerfile` del repo, usando `RAILWAY_TOKEN` para autenticar.

**Las migraciones y el primer administrador no corren desde este pipeline — corren dentro del propio contenedor al arrancar** (`seedFirstAdminIfConfigured()` en `main.ts`, después de que `TypeOrmModule.forRootAsync` aplica las migraciones pendientes porque `DB_MIGRATIONS_RUN=true` está seteado en el servicio de Railway). Ambos son idempotentes: si ya hay un admin, o si una migración ya se aplicó, no hacen nada.

**Por qué no hay un job `migrate` ni un paso `railway ssh` en el runner de GitHub Actions:** Postgres vive en la red privada de Railway (`postgres.railway.internal`), que **no es alcanzable desde internet** — ni desde un runner de GitHub Actions ni desde ninguna máquina fuera de Railway. `railway ssh` tampoco es una opción confiable para CI: necesita una SSH key registrada con la cuenta y el host `ssh.railway.com` ya aceptado en `known_hosts`, ninguno de los cuales existe en un runner limpio. Por eso tanto las migraciones como el seed del admin se resolvieron moviéndolos al propio proceso de arranque del backend, que sí corre dentro de la red privada de Railway.

Esto es seguro porque hay **una sola instancia** del backend en este entorno de desarrollo. Si en algún momento corren varias instancias en paralelo, hay que volver a `DB_MIGRATIONS_RUN=false` y correr las migraciones como paso explícito (único) antes del deploy — ver la nota de `migrationsRun` más abajo. El seed del admin es seguro igual con varias instancias (usa `existsAdmin()` antes de insertar), pero si se quiere evitar el intento redundante en cada instancia, se puede acotar a un solo proceso con la misma lógica.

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
- **`migrationsRun` en la app está controlado por `DB_MIGRATIONS_RUN`** (por defecto `false`, pero `true` en el servicio de Railway de este proyecto — ver la nota en la sección CD). Si en algún momento se agrega una segunda instancia del backend corriendo en paralelo, hay que volver a `false` y correr las migraciones como paso explícito (único) antes del deploy, para evitar condiciones de carrera entre instancias arrancando al mismo tiempo.

## Variables y secretos necesarios

**Secreto de repositorio** (*Settings → Secrets and variables → Actions*): **`CLAUDE_CODE_OAUTH_TOKEN`**, para la revisión de arquitectura con LLM (ver arriba).

**Secreto de GitHub** (*Settings → Environments → development* del repo): solo **`RAILWAY_TOKEN`** — un token de proyecto generado desde el dashboard de Railway (*Project Settings → Tokens*), con acceso al proyecto `oportunext-backend`.

Todo lo demás (conexión a la base de datos, `JWT_SECRET`, `ADMIN_EMAIL`/`ADMIN_PASSWORD`, SMTP, `CORS_ORIGIN`, etc. — ver `.env.example` para la lista completa) son **variables del servicio en Railway**, no secretos de GitHub: el contenedor las lee directamente de su propio entorno al arrancar. Se administran con `railway variable set <KEY>=<VALUE> --service backend` o desde el dashboard.

**Correo:** Railway bloquea el SMTP saliente por debajo del plan Pro, así que en el despliegue el correo va por la API de Resend con el dominio `oxtunity.com` verificado: `MAIL_TRANSPORT=resend`, `RESEND_API_KEY` (*API Keys* en Resend, permiso *Sending access* limitado al dominio) y `MAIL_FROM` con una dirección del dominio. Opcional: `MAIL_REPLY_TO` para que las respuestas lleguen a un buzón real. Van en el servicio `backend` y en `notification-worker` de **cada** entorno de Railway, con su propio valor:

| Variable | `development` (rama `develop`) | `production` (rama `main`) |
| --- | --- | --- |
| `MAIL_FROM` | `oXtunity Dev <no-reply@oxtunity.com>` | `oXtunity <no-reply@oxtunity.com>` |
| `RESEND_API_KEY` | clave propia de desarrollo | clave propia de producción |
| `FRONTEND_URL` | URL del frontend de desarrollo | `https://oxtunity.com` |
| `CORS_ORIGIN` | URL del frontend de desarrollo | `https://oxtunity.com,https://www.oxtunity.com` |

Brevo (`MAIL_TRANSPORT=brevo`, `BREVO_API_KEY`) sigue disponible como alternativa.

**Worker de notificaciones:** el servicio `notification-worker` de Railway usa la misma imagen que la API, con el comando de arranque `node dist/modules/notification/infrastructure/notification-worker.js` (en *Settings → Deploy* del servicio). El CD lo despliega después de la API. Sus variables son referencias a las del servicio `backend` (`${{backend.DB_HOST}}`, `${{backend.BREVO_API_KEY}}`, etc.), así que se cambian en un solo lugar, más `REDIS_URL=${{Redis.REDIS_URL}}` del servicio Redis del proyecto. La API no usa Redis: deja los avisos en la tabla `notification_outbox` y el worker los encola y los envía.

**Observabilidad (SigNoz, ADR-021):** la API y el worker cargan `dist/observability/telemetry.js` antes de arrancar y envían trazas a SigNoz Cloud con OpenTelemetry. Sin `OTEL_EXPORTER_OTLP_ENDPOINT` no se envía nada. Variables en `backend`:

| Variable | Valor |
|---|---|
| `NODE_OPTIONS` | `--import ./dist/observability/telemetry.js` |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `https://ingest.<región>.signoz.cloud:443` (región de la cuenta: `us`, `eu` o `in`) |
| `OTEL_EXPORTER_OTLP_HEADERS` | `signoz-ingestion-key=<clave de ingesta>` (secreto, nunca en el repo) |
| `OTEL_SERVICE_NAME` | `oportunext-api` |
| `OTEL_RESOURCE_ATTRIBUTES` | `deployment.environment=development` o `deployment.environment=production`, según el entorno de Railway |

En `notification-worker`, las mismas variables por referencia (`${{backend.OTEL_EXPORTER_OTLP_ENDPOINT}}`, etc.), salvo `OTEL_SERVICE_NAME=oportunext-worker`. Las query strings se reemplazan por `redacted` antes de salir (pueden llevar la ubicación exacta del voluntario), y SQL se traza sin valores.

**Archivos de perfiles y organizaciones:** en producción, si `PROFILE_STORAGE_DRIVER` no está definido se usa Cloudinary con las mismas variables `CLOUDINARY_*` de las imágenes de las convocatorias. Con `PROFILE_STORAGE_DRIVER=memory` la API no arranca en producción. Para que el gestor pueda descargar los CV, en la consola de Cloudinary hay que activar *Settings → Security → "Allow delivery of PDF and ZIP files"* (viene desactivado en el plan gratuito).

## Local / Docker Compose

- `docker-compose.dev.yml`: levanta Postgres y Mailpit (recibe los correos de desarrollo, interfaz en http://localhost:8025), para desarrollar el Nest app con `npm run start:dev` en el host.
- `docker-compose.yml`: levanta Postgres + API en contenedores, pensado como referencia de producción/staging local.

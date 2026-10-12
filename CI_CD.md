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

Se ejecuta en cada push a `main`. Despliega a **Railway** (proyecto `oportunext-backend`, servicio `backend`, único entorno de desarrollo compartido por el equipo).

1. `railway up --service backend --ci` — sube el código y lo construye con el `Dockerfile` del repo, usando `RAILWAY_TOKEN` para autenticar.
2. `railway ssh --service backend -- node dist/.../seed-admin.js` — crea el primer administrador si todavía no existe ninguno (usa `ADMIN_EMAIL`/`ADMIN_PASSWORD` ya configurados como variables del servicio en Railway, no como secretos de GitHub). Idempotente: si ya hay un admin, no hace nada.

**Las migraciones no corren desde este pipeline.** `DB_MIGRATIONS_RUN=true` está seteado en el servicio de Railway, así que corren automáticamente al arrancar el contenedor (`TypeOrmModule.forRootAsync` en `app.module.ts`). Esto es seguro porque hay **una sola instancia** del backend en este entorno de desarrollo — con más de una instancia corriendo en paralelo, correr las migraciones al bootear genera condiciones de carrera y habría que volver a un paso explícito y secuencial (ver la nota de `migrationsRun` más abajo).

**Por qué no hay un job `migrate` separado corriendo en el runner de GitHub Actions:** Postgres vive en la red privada de Railway (`postgres.railway.internal`), que **no es alcanzable desde internet** — ni desde un runner de GitHub Actions ni desde ninguna máquina fuera de Railway. Por la misma razón, `seed-admin` se ejecuta con `railway ssh` (dentro del contenedor ya desplegado, que sí tiene acceso a esa red), no como un paso suelto del runner.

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

**Secreto de GitHub** (*Settings → Environments → development* del repo): solo **`RAILWAY_TOKEN`** — un token de proyecto generado desde el dashboard de Railway (*Project Settings → Tokens*), con acceso al proyecto `oportunext-backend`.

Todo lo demás (conexión a la base de datos, `JWT_SECRET`, `ADMIN_EMAIL`/`ADMIN_PASSWORD`, SMTP, `CORS_ORIGIN`, etc. — ver `.env.example` para la lista completa) son **variables del servicio en Railway**, no secretos de GitHub: `railway up` y `railway ssh` las inyectan automáticamente dentro del entorno donde corre el contenedor. Se administran con `railway variable set <KEY>=<VALUE> --service backend` o desde el dashboard.

## Local / Docker Compose

- `docker-compose.dev.yml`: levanta Postgres y Mailpit (recibe los correos de desarrollo, interfaz en http://localhost:8025), para desarrollar el Nest app con `npm run start:dev` en el host.
- `docker-compose.yml`: levanta Postgres + API en contenedores, pensado como referencia de producción/staging local.

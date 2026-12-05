# CLAUDE.md

Instrucciones de proyecto para cualquier asistente de IA (Claude Code u otro) que trabaje en este repo. Léelo antes de escribir o modificar código.

## Qué es este proyecto

API backend de **oXtunity** (antes OportuNext; los repos y los identificadores técnicos conservan `oportunext`), plataforma que centraliza convocatorias de voluntariado (búsqueda por área, modalidad, horario y ubicación, postulación, seguimiento) para el curso *Taller de Aplicaciones Sociales* (UNMSM, Grupo 4).

El contexto de producto completo — hipótesis, alcance del MVP, flujos, criterios de aceptación, ADRs y diagramas C4 — vive en el repo hermano [`oportunext-arquitectura`](https://github.com/Vibetercitos/oportunext-arquitectura) (`docs/mvp1-alcance-y-flujos.md`, `docs/erd.md`, `docs/adr/`, `plataforma-voluntariados.dsl`). Este repo es solo la API; no dupliques esa documentación acá, enlázala.

## Stack y arquitectura

- Node 24 (fijado en `.nvmrc` y `engines`; usa `nvm use`), NestJS 12 + TypeScript, **arquitectura hexagonal** (ports & adapters): dominio sin dependencias de NestJS/TypeORM, casos de uso definiendo puertos, adaptadores de entrada (controllers) y salida (repositorios TypeORM, servicios externos) implementándolos.
- PostgreSQL vía TypeORM. **`synchronize` está desactivado siempre** — todo cambio de esquema pasa por una migración versionada en `src/migrations/` (ver [`CI_CD.md`](./CI_CD.md) para el flujo completo).
- Módulos de dominio del MVP 1: Identidad, Perfiles, Convocatorias, Postulaciones, Moderación (solo denuncias, sin moderación previa).
- Desplegado en Railway (Postgres + API conectados por red privada).

## Convenciones de arquitectura hexagonal

Cada módulo de dominio (`src/modules/<modulo>/`) sigue esta estructura:

```
domain/            # entidades y value objects; sin @nestjs/* ni typeorm; archivos sin sufijo .entity.ts
application/
  ports/           # puertos como clases abstractas
  use-cases/       # reciben un Actor (userId, role, orgId), nunca el JWT
infrastructure/
  in/              # controllers, procesadores de colas, handlers de eventos
  out/             # repositorios adaptadores + mappers; modelos ORM en *.orm.entity.ts
<modulo>.module.ts # cableado puerto -> adaptador
```

- La entidad TypeORM es solo el modelo de la tabla: el puerto lo implementa un repositorio adaptador con mapper.
- Escrituras en datos de otro módulo: solo por su puerto público. Lecturas para listados: se permite un JOIN de solo lectura en un adaptador de consulta.
- Seguridad en `SecurityModule` compartido: todo endpoint es privado por defecto; los públicos usan `@Public()`, y los roles se declaran con `@Roles(...)`.
- **Control automático (ADR-022):** `npm run lint:arch` verifica estas reglas con dependency-cruiser (`.dependency-cruiser.cjs`) y corre en CI; una violación nueva bloquea el PR. La línea base (`.dependency-cruiser-known-violations.json`) está vacía desde el 4/12/2026: no la uses para aceptar violaciones nuevas. Además, `src/architecture.spec.ts` bloquea el SQL que escribe en tablas de otro módulo. Antes de abrir un PR, corre `/arch-review`: revisa el diff contra estas convenciones, incluido lo que una regla no puede expresar. En cada PR, el workflow `arch-review.yml` hace la misma revisión y comenta en GitHub. Corrige lo que reporte en commits pequeños.
- Cada módulo registra sus modelos ORM con `TypeOrmModule.forFeature` (la app usa `autoLoadEntities`). El CLI de migraciones (`src/database/data-source.ts`) carga todo `*.entity.ts`: por eso los archivos de dominio no usan ese sufijo.

## Idioma del código

- **Código siempre en inglés:** carpetas, archivos, slices, módulos, clases, funciones, variables, tipos, rutas de la API, tablas, columnas y valores de enums.
- **En español:** los textos que ve el usuario y la documentación (specs de OpenSpec, ADRs, README, CLAUDE.md).
- Las specs usan los términos del negocio en español; al implementar se traducen con este glosario. Si aparece un término nuevo, se agrega aquí antes de usarlo en el código.

| Dominio (specs) | Código |
|---|---|
| Roles: voluntario, gestor, administrador | `volunteer`, `manager`, `admin` |
| identidad | `identity` |
| organización | `organization` |
| perfil | `profile` |
| convocatoria | `opportunity` |
| postulación | `application` |
| denuncia | `report` |
| moderación | `moderation` |
| notificación | `notification` |
| búsqueda, cerca de mí | `search`, `nearby` |
| Estados de convocatoria: borrador, publicada, cerrada/vencida, dada de baja | `draft`, `published`, `closed`, `removed` |
| Estados de postulación: enviada, en revisión, aceptada, rechazada, retirada | `submitted`, `in_review`, `accepted`, `rejected`, `withdrawn` |
| Estados de denuncia: pendiente, desestimada, confirmada | `pending`, `dismissed`, `upheld` |
| Categoría de convocatoria: educación, medio ambiente, salud, cultura, animales, alimentación | `education`, `environment`, `health`, `culture`, `animals`, `food` |
| Modalidad: presencial, híbrida, virtual | `in_person`, `hybrid`, `remote` |
| Ubicación, ubigeo (departamento, provincia, distrito) | `location` (`department`, `province`, `district`) |
| Habilidades deseadas, requisitos, cupos, horario | `skills`, `requirements`, `slots`, `schedule` |
| Origen de la baja: denuncia, administrador | `report`, `admin` |

## Especificaciones: OpenSpec (obligatorio antes de implementar)

Este repo usa [OpenSpec](https://github.com/Fission-AI/OpenSpec) para spec-driven development. **Toda funcionalidad nueva o cambio de comportamiento debe tener su spec en `openspec/` antes de escribir código de implementación.**

- `openspec/specs/` — fuente de verdad: comportamiento actual del sistema, por dominio.
- `openspec/changes/<nombre-del-cambio>/` — propuestas en curso: `proposal.md` (qué y por qué), `design.md` (cómo), `specs/` (delta: `## ADDED/MODIFIED/REMOVED Requirements`), `tasks.md` (checklist de implementación).
- Comandos disponibles como slash commands de Claude Code: `/opsx:propose`, `/opsx:explore`, `/opsx:update`, `/opsx:apply`, `/opsx:archive`, `/opsx:sync`. Equivalentes genéricos en `.agents/skills/` para otros asistentes.
- Flujo: **propose → review/validate → apply → archive**. No se implementa código de producción sin que exista primero el proposal + spec aprobados.
- Escribe los artefactos (`proposal.md`, `spec.md`, etc.) en **español**, consistente con el resto de la documentación del proyecto.

Antes de empezar cualquier feature: revisa si ya existe spec relacionada en `openspec/specs/`, y si no, arranca con `/opsx:propose` en vez de ir directo al código.

## Migraciones

Nunca uses `synchronize: true` ni edites una migración ya mergeada. Flujo y reglas completas en [`CI_CD.md`](./CI_CD.md).

## CI/CD

Ver [`CI_CD.md`](./CI_CD.md) y [`.github/workflows/`](./.github/workflows) — todo PR debe pasar lint, tests y build antes de mergear.

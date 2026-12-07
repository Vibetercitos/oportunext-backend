# Proposal

## Why

La arquitectura hexagonal del backend (ADR-005) solo se verificaba en la revisión humana, y casi todo el código se genera con Claude Code. Un escaneo del 3/12/2026 confirmó que el dominio y la capa de aplicación están limpios, pero hay 9 importaciones entre módulos que se saltan los puertos públicos (`application` → `profile`, `onboarding` → `identity` y `profile`, `profile` → `identity`). Es la deriva que el ADR-022 decidió controlar (*Architecture drift reduction with LLMs*, Radar vol. 34).

## What Changes

- **Reglas deterministas** con dependency-cruiser (`.dependency-cruiser.cjs`):
  - el dominio no depende de NestJS, TypeORM, BullMQ, Redis ni de la infraestructura;
  - la capa de aplicación no depende de la infraestructura;
  - otro módulo se usa solo por sus puertos públicos, con excepciones documentadas (la clase de módulo de NestJS y los modelos ORM);
  - los modelos ORM ajenos solo se usan desde infraestructura;
  - no hay ciclos.
- **Línea base:** las 9 violaciones existentes quedan en `.dependency-cruiser-known-violations.json`. No bloquean, pero cualquier violación nueva sí. Se corrigen después, de a una, con el equipo.
- **CI:** un paso `npm run lint:arch` en el job `build-and-test`.
- **Revisión semántica con LLM:** el comando `/arch-review` de Claude Code revisa el diff contra el `CLAUDE.md` y los ADR (lógica fuera del dominio, uso del JWT, entidades ORM como dominio, glosario). Solo sugiere.
- `CLAUDE.md` documenta el control.
- Sin cambios de comportamiento de la API (`skip_specs`).

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- `.dependency-cruiser.cjs`, `.dependency-cruiser-known-violations.json`, `package.json` (`lint:arch`, `lint:arch:baseline` y la dependencia de desarrollo `dependency-cruiser` 18.9, la primera compatible con TypeScript 6).
- `.github/workflows/ci.yml`, `.claude/commands/arch-review.md` y `CLAUDE.md`.

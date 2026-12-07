# Proposal

## Why

La revisión con LLM del PR #30 (`/arch-review`, ADR-022) dejó una duda: `IngestOpportunities` recibe la hora como `now: () => Date = () => new Date()`, mientras el resto de los casos de uso usan el puerto `Clock`. Funciona, pero rompe la convención del `CLAUDE.md`, y es el tipo de patrón que el código generado con IA copia después.

## What Changes

- `IngestOpportunities` recibe el puerto `Clock` por constructor, sin valor por defecto.
- El cron de la ingesta le pasa `SystemClock`.
- La prueba del caso de uso usa un `Clock` fijo.
- Sin cambios de comportamiento ni de la API (`skip_specs`).

## Impact

- `src/modules/ingestion/application/use-cases/ingest-opportunities.use-case.ts` y su prueba.
- `src/modules/ingestion/infrastructure/in/ingest-opportunities.cron.ts`.

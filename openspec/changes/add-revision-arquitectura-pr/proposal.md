# Proposal

## Why

El ADR-022 instaló una revisión con LLM (`/arch-review`), pero depende de que cada dev se acuerde de correrla. No hay registro de que se haya usado en los PRs, salvo en `fix-deriva-arquitectura`.

La forma en que otros equipos aplican *Architecture drift reduction with LLMs* tiene tres patrones que nos faltan:

- **Revisión automática en cada PR.** Los sensores inferenciales (el LLM como juez) corren en el pipeline después de integrar y comentan en el PR. El autor corrige con su agente (Böckeler, martinfowler.com; Platform Toolsmith).
- **Mensajes de error escritos para el agente, con la corrección incluida** (OpenAI, *Harness engineering*).
- **Promover a regla determinista lo que el LLM encuentra.** La revisión de `fix-deriva-arquitectura` encontró SQL contra tablas de otros módulos, y dependency-cruiser no lo ve porque solo analiza los `import`.

## What Changes

- **Workflow `arch-review.yml`** (*Arquitectura (LLM)*): en cada PR a `develop` o `main` que toca `src/` o `test/`, `anthropics/claude-code-action@v1` sigue `.claude/commands/arch-review.md` sobre el diff.
  - Comenta en las líneas exactas y mantiene un único resumen que se actualiza en cada push.
  - No bloquea el merge.
  - Solo tiene permiso de leer código y comentar.
  - Sin el secret `CLAUDE_CODE_OAUTH_TOKEN`, termina en verde con un aviso.
- **Regla determinista nueva** en `src/architecture.spec.ts`: el SQL de un módulo no escribe (`INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`) en tablas de otro módulo. El dueño de cada tabla se toma de su `@Entity`. Las lecturas siguen permitidas para listados y las revisa `/arch-review`.
- **Mensajes con la corrección incluida:** cada regla de `.dependency-cruiser.cjs` dice cómo corregir la violación, y `lint:arch` usa la salida `err-long`, que imprime ese mensaje.
- **`/arch-review` con criterio explícito:**
  - "reporta, no juzgues" (sin excusas de código legado);
  - todos los chequeos son obligatorios;
  - qué ignorar (pruebas, `openspec/`, `docs/`, el lockfile);
  - sin comentarios de estilo;
  - también corre `src/architecture.spec.ts`.
- `CI_CD.md` y `CLAUDE.md` documentan el flujo y los requisitos (la Claude GitHub App y el secret).
- Sin cambios de comportamiento de la API (`skip_specs`).

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- `.github/workflows/arch-review.yml`, `src/architecture.spec.ts`, `.dependency-cruiser.cjs`, `package.json` (`lint:arch`), `.claude/commands/arch-review.md`, `CI_CD.md` y `CLAUDE.md`.
- **Configuración del repo (admin):** instalar la Claude GitHub App y crear el secret `CLAUDE_CODE_OAUTH_TOKEN`. El token usa una suscripción de Claude, así que no hay costo por uso.
- **Dependencia:** depende de `fix-deriva-arquitectura` (PR #31). La action toma `.claude/` de la rama base, así que el comando mejorado rige después de fusionarse en `develop`.

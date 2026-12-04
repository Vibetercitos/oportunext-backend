# Proposal

## Why

El ADR-022 (*Architecture drift reduction with LLMs*, Radar vol. 34) definió tres pasos: reglas deterministas en CI, revisión semántica con LLM y corrección con PRs pequeños generados con Claude Code. Los dos primeros quedaron instalados en `add-control-arquitectura`. El tercero no: las 9 violaciones de la línea base siguen igual desde el 3/12/2026.

Las 9 tienen la misma causa. Hay cuatro servicios que otros módulos usan, pero que viven fuera de `application/ports/`:

- `AccountNames` y `OnboardingAccount` en `identity`;
- `ProfileAccessService` (con los tipos de `ProfilePresenter`) y `ProfileCompletion` en `profile`.

Además, una revisión con LLM del PR #30 y del código encontró deriva que dependency-cruiser no puede ver, porque solo analiza los `import`: SQL escrito en strings que lee tablas de otros módulos, y reglas de negocio dentro del SQL de un adaptador. `/arch-review` todavía no revisa esos casos.

## What Changes

- **Puertos públicos**, como clases abstractas en `application/ports/`:
  - `identity`: `AccountNamesPort` y `OnboardingAccountPort`;
  - `profile`: `ProfileAccessPort` (con los tipos `OwnerProfileView`, `ManagerProfileView` y `ManagerProfileSummary`) y `ProfileCompletionPort`.
  - Las clases que ya existían implementan esos puertos. Los módulos exportan los puertos en lugar de las clases concretas.
- **Consumidores:**
  - `onboarding`, `application` y el adaptador de nombres de `profile` dependen solo de esos puertos;
  - `application` deja de leer el repositorio de `profile` para saber si un perfil está completo y usa `ProfileCompletionPort`.
- **Línea base de dependency-cruiser:** de 9 violaciones a 0.
- **`/arch-review`:**
  - acepta un PR, un commit o un rango a revisar;
  - agrega chequeos de SQL contra tablas de otro módulo, reglas de negocio en el SQL, puertos de persistencia ajenos usados como públicos, rutas sin decisión de acceso explícita y uso de `new Date()` en lugar de `Clock`;
  - indica cómo dejar el reporte en el PR.
- `CLAUDE.md` refleja la línea base vacía.
- Sin cambios de comportamiento de la API (`skip_specs`).

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- **`identity`:** `application/ports/account-names.port.ts`, `application/ports/onboarding-account.port.ts`, `application/account-names.ts`, `application/onboarding-account.ts` e `identity.module.ts`.
- **`profile`:** `application/ports/profile-access.port.ts`, `application/ports/profile-completion.port.ts`, `application/profile-access.service.ts`, `application/profile-completion.ts`, `application/profile-presenter.ts`, `profile.module.ts` y el adaptador `identity-account-name.ts`.
- **`onboarding`:** `onboarding-guide.ts`, su prueba y `onboarding.module.ts`.
- **`application`:** `ProfileLookupPort`, `ProfileModuleAdapter` y los casos de uso de postulantes.
- **Configuración:** `.dependency-cruiser-known-violations.json`, `.claude/commands/arch-review.md` y `CLAUDE.md`.
- **Fuera de alcance:** los hallazgos del PR #30 se reportan a su autora en el PR y no se corrigen aquí. La lectura de `profiles` por `recommendation` a través del repositorio queda como duda para un cambio aparte.

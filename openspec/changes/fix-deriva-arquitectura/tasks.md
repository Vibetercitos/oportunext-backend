# Tasks

## 1. Revisión con LLM

- [x] 1.1 Correr `/arch-review` sobre el diff del PR #30 (oportunidades externas) y registrar los hallazgos, separando violaciones de dudas
- [x] 1.2 Recorrer el SQL de los adaptadores buscando tablas de otros módulos, que dependency-cruiser no ve, y agregar ese chequeo y los demás hallazgos a `.claude/commands/arch-review.md`

## 2. Corrección de la línea base

- [x] 2.1 `AccountNamesPort` y `OnboardingAccountPort` en `identity/application/ports`; las clases existentes los implementan y `IdentityModule` exporta solo los puertos
- [x] 2.2 `ProfileAccessPort` (con los tipos de vista) y `ProfileCompletionPort` en `profile/application/ports`; `ProfileModule` exporta los puertos y el repositorio que usa `recommendation`
- [x] 2.3 `onboarding`, `application` y el adaptador de nombres de `profile` dependen de los puertos; la prueba de `OnboardingGuide` usa dobles de los puertos
- [x] 2.4 Verificar con `npx depcruise src --config .dependency-cruiser.cjs` (sin línea base) que hay 0 violaciones y regenerar la línea base
- [x] 2.5 Verificar `npm run lint`, `npm run test` y `npm run build` en local
- [ ] 2.6 Verificar `npm run test:e2e` en el CI del PR (el cableado de Nest solo se prueba con la app levantada)

## Workflow follow-up

- Publicar el reporte de `/arch-review` en el PR como evidencia.
- Fusionar y archivar el change.
- Hallazgos del PR #30 para su autora: la baja por fuente se registra como `removal_origin = 'admin'`, y la regla de republicar está en el SQL del adaptador.

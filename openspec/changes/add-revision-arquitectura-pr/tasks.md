# Tasks

## 1. Reglas deterministas

- [x] 1.1 Prueba en `src/architecture.spec.ts`: el SQL de un módulo no escribe en tablas de otro (dueño según `@Entity`). Verificar que pasa sobre el código actual y que falla con un archivo de prueba que hace `UPDATE opportunities` desde `moderation`
- [x] 1.2 Mensajes con la corrección en cada regla de `.dependency-cruiser.cjs` y `lint:arch` con `--output-type err-long`. Verificar que una importación de `@nestjs/common` en un dominio muestra la corrección

## 2. Revisión con LLM en el PR

- [x] 2.1 `.github/workflows/arch-review.yml` con `anthropics/claude-code-action@v1`, permisos mínimos, concurrencia por PR, herramientas permitidas acotadas y salida en verde sin el secret
- [x] 2.2 Criterio en `.claude/commands/arch-review.md`: reporta sin juzgar, chequeos obligatorios, qué ignorar, sin ruido y correr `src/architecture.spec.ts`
- [x] 2.3 Documentar el flujo y los requisitos en `CI_CD.md` y `CLAUDE.md`
- [ ] 2.4 Con la Claude GitHub App y el secret configurados, y el PR #31 en `develop`, verificar en un PR real que el agente comenta en las líneas y actualiza el resumen después de un push

## 3. Verificación

- [x] 3.1 `npm run lint`, `npm run lint:arch`, `npm run test` y `npm run build` en local
- [ ] 3.2 CI del PR en verde, incluido el job *Arquitectura (LLM)* en verde sin el secret

## Workflow follow-up

- Admin del repo: instalar la Claude GitHub App y crear el secret `CLAUDE_CODE_OAUTH_TOKEN`.
- Fusionar primero el PR #31, luego este.
- Actualizar el ADR-022 en `oportunext-arquitectura` con la revisión automática.

# Tasks

## 1. Reglas deterministas

- [x] 1.1 `.dependency-cruiser.cjs` con las reglas hexagonales del `CLAUDE.md` y las excepciones documentadas; verificar con `npx depcruise src` que solo quedan las 9 violaciones de deriva del escaneo
- [x] 1.2 Línea base en `.dependency-cruiser-known-violations.json` y scripts `lint:arch` y `lint:arch:baseline`; verificar que `npm run lint:arch` pasa y que una importación de `@nestjs/common` en un archivo de dominio lo hace fallar
- [x] 1.3 Paso `npm run lint:arch` en el CI; verificar que el job pasa en el PR

## 2. Revisión semántica

- [x] 2.1 Comando `/arch-review` en `.claude/commands/` y nota en `CLAUDE.md`; verificar ejecutándolo sobre el diff de este change

## Workflow follow-up

- Fusionar y archivar el change.
- Corregir las 9 violaciones de la línea base con sus dueños, regenerando la línea base después de cada arreglo.

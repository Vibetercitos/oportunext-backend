---
description: "Revisa el diff contra la arquitectura hexagonal (ADR-005, ADR-022) antes de abrir un PR"
---

Revisión de arquitectura del cambio actual (Architecture drift reduction with LLMs, ADR-022). Complementa a `npm run lint:arch`: las reglas deterministas detectan quién importa a quién; esta revisión detecta lo que una regla no puede expresar. **Solo sugiere**: no edites archivos salvo que el usuario lo pida después.

1. **Contexto.** Lee `CLAUDE.md` (secciones "Convenciones de arquitectura hexagonal" e "Idioma del código", con su glosario) y, si el cambio toca un área con decisión registrada, el ADR correspondiente del repo `oportunext-arquitectura` (`docs/adr/`).

2. **Reglas deterministas.** Corre `npm run lint:arch` y `npx vitest run src/architecture.spec.ts` (incluye la regla del SQL que escribe en tablas de otro módulo). Si fallan, reporta cada violación con su regla y la corrección que indica el mensaje, y detente: hay que corregirla antes de seguir.

3. **Diff a revisar.** Si `$ARGUMENTS` trae un número de PR, usa `gh pr diff <número>`; si trae un commit o un rango, `git diff <rango>`. Sin argumentos, `git diff origin/develop...HEAD` más los cambios sin commitear (`git diff` y `git diff --staged`). Revisa solo lo que cambió y lo que eso afecta directamente.

4. **Revisión semántica.** Busca en el diff, con evidencia (archivo:línea):
   - Lógica de negocio fuera del dominio o de los casos de uso: reglas en controllers, adaptadores, mappers o entidades ORM.
   - Casos de uso que leen el JWT, la request o `process.env` en lugar de recibir el `Actor` y sus dependencias por constructor.
   - Entidades ORM (`*.orm.entity.ts`) usadas como modelo de dominio, o un puerto implementado por la entidad ORM en lugar de un repositorio adaptador con mapper.
   - Escrituras en tablas de otro módulo que no pasan por su puerto público, o lecturas que no son un JOIN de solo lectura en un adaptador de consulta.
   - Puertos que no son clases abstractas en `application/ports`, o que exponen tipos de TypeORM o NestJS.
   - Endpoints sin `@Roles(...)` ni `@Public()` explícito cuando el cambio agrega una ruta.
   - Términos del dominio en el código que no siguen el glosario (código en inglés, textos al usuario en español).
   - Cambios de entidad sin migración en `src/migrations/`.
   - Código que repite un patrón ya marcado en `.dependency-cruiser-known-violations.json` (la deriva que ya existe no debe crecer).
   - SQL escrito en strings (`query(...)`, `createQueryBuilder` con SQL crudo) que toca tablas de otro módulo. dependency-cruiser solo ve los `import`, no el SQL. Escribir en una tabla ajena es una violación. Leerla fuera de un adaptador de consulta para listados es una duda.
   - Reglas de negocio escondidas en el SQL de un adaptador: transiciones de estado, valores de enum con significado de negocio o condiciones que deberían estar en el dominio.
   - El puerto de persistencia de otro módulo (`*.repository.port.ts`) usado como si fuera su puerto público.
   - Rutas sin `@Public()`, `@OptionalAuth()` ni `@Roles(...)`: quedan privadas por defecto, pero el acceso debe ser una decisión explícita.
   - Casos de uso que leen la hora con `new Date()` en lugar del puerto `Clock`.

5. **Criterio.** Estas reglas aplican siempre:
   - **Reporta, no juzgues.** No descartes una violación porque "ya existía", "es código legado" o "es un caso especial". Si una excepción está documentada en `CLAUDE.md`, cítala; si no lo está, es un hallazgo.
   - **Revisa todo lo de la lista.** Cada punto del paso 4 es obligatorio, no una sugerencia.
   - **Qué ignorar:** `*.spec.ts`, `*.e2e-spec.ts` y fixtures de prueba (salvo que dupliquen lógica de producción), `openspec/`, `docs/`, `package-lock.json` y el contenido de migraciones ya aplicadas. Sí revisa que exista una migración cuando cambia una entidad.
   - **Sin ruido:** no comentes estilo, formato ni preferencias personales. Si no hay hallazgos, el reporte es una línea.

6. **Reporte.** Una lista ordenada por gravedad. Para cada hallazgo: archivo:línea, qué regla de `CLAUDE.md` o qué ADR contradice, por qué importa y la corrección más pequeña. Separa lo que es una violación de lo que es una duda. Si no hay hallazgos, dilo en una línea. No propongas refactors fuera del alcance del diff.

7. **Registro.** Si el usuario lo pide, publica el reporte como comentario del PR (`gh pr comment <número> --body-file <archivo>`), con el título `Revisión de arquitectura (/arch-review, ADR-022)`. Las correcciones van en commits pequeños, y después de cada una se vuelven a correr `npm run lint:arch` y las pruebas.

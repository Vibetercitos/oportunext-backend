# Proposal

## Why

El `CLAUDE.md` es el contexto con el que trabaja la IA, y en los PR es lo único que lee la revisión automática de arquitectura (`arch-review.yml`, ADR-022): los ADR están en el repo privado `oportunext-arquitectura`, que la action no puede leer.

Ese contexto quedó atrás del código, una deriva entre la documentación y el sistema:

- describe una plataforma de voluntariados, cuando desde el ADR-023 el catálogo incluye becas, prácticas y otras oportunidades académicas;
- lista 5 módulos y el código tiene 12 (`audit`, `ingestion`, `location`, `metrics`, `notification`, `onboarding` y `recommendation` no aparecen);
- de los ADR solo menciona el ADR-022, así que la revisión en CI no conoce el outbox con BullMQ, el recomendador sin LLM ni las reglas de la ingesta.

## What Changes

- Descripción del producto según el ADR-023.
- Tabla de los 12 módulos con lo que hace cada uno. `ingestion` y `notification` quedan como excepción conocida a la estructura hexagonal, porque son procesos aparte (cron y worker).
- Sección «Decisiones vigentes (resumen de los ADR)»: una regla para el código por cada ADR que afecta al backend, con la indicación de actualizarla en el mismo PR cuando una decisión cambie.
- Solo documentación: sin cambios de código ni de comportamiento (`skip_specs`).

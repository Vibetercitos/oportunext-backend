# Design

## Context

Corre en el Worker (BullMQ + Redis), separado del proceso API. Consume el evento `PostulacionCambioEstado` que emite `postulaciones`. Redis está reservado solo para esta cola en el MVP 1 (`mvp1-alcance-y-flujos.md`, sección 6).

## Goals / Non-Goals

**Goals:**
- Garantizar un solo correo por cambio de estado aunque el job se reintente (requisito explícito del spec).
- Que un proveedor de correo caído no pierda notificaciones (reintento con backoff, no descarte).

**Non-Goals:**
- Elegir el proveedor de correo (decisión técnica pendiente, no bloquea el diseño del flujo).
- Plantillas de correo con diseño rico (texto simple alcanza para el MVP 1).

## Decisions

### Idempotencia con una clave única por transición, no por job de BullMQ
`idempotency_key = hash(postulacion_id, status_notificado)`, con un índice único en `notificaciones_enviadas`. Antes de enviar, el worker intenta insertar la fila; si falla por duplicado, no envía.

**Por qué:** el `jobId` de BullMQ no es suficiente por sí solo — un reintento automático de BullMQ reusa el mismo job, pero una condición de carrera entre dos consumidores (si algún día hay más de un worker corriendo) podría procesar el mismo evento dos veces. La unicidad a nivel de base de datos es la garantía real, igual que el patrón ya usado para "no postular dos veces" en `postulaciones`.

### Insertar la fila de idempotencia antes de enviar el correo, no después
El orden es: insertar en `notificaciones_enviadas` (falla si ya existe) → recién ahí enviar el correo.

**Por qué:** si fuera al revés (enviar primero, registrar después), un fallo justo después de enviar pero antes de registrar causaría un reenvío en el reintento — exactamente el bug que el requirement prohíbe. Insertar primero puede, en el peor caso, registrar un envío que después falla al mandarse (no se reintentaría), lo cual es el trade-off más seguro entre "duplicar" y "no reintentar un fallo real".

### Contrato de la API / Eventos
Esta sección es la fuente de verdad del contrato de eventos consumidos por `notificaciones`.

**Evento Consumido:** `PostulacionCambioEstado` (`application.status_changed`)

| Evento / Acción | Origen | Payload | Resultado | Idempotency Key |
|---|---|---|---|---|
| `application.status_changed` | `ApplicationModule` | `{ applicationId, opportunityId, volunteerId, previousStatus, newStatus, changedAt }` | Envío de correo al voluntario con el nuevo estado | `sha256(applicationId + ':' + newStatus)` |

## Riesgos / Trade-offs

- **[Riesgo]** Con el orden elegido (insertar antes de enviar), si el envío de correo falla después de insertar la fila de idempotencia, ese correo nunca se reintenta → **[Mitigación]** aceptado para el MVP 1: es preferible nunca duplicar un correo a arriesgar duplicarlo; se puede revisar si en producción se detectan fallos de envío frecuentes (ej. agregando un estado `fallido` reintentable manualmente).
- **[Riesgo]** Proveedor de correo sin cuota suficiente para el volumen del piloto → fuera del alcance de este design (decisión de producto/infraestructura).

## Migration Plan

1. Migración TypeORM: tabla `notificaciones_enviadas` con índice único en `idempotency_key`.
2. Sin datos previos que migrar.
3. Rollback: `npm run migration:revert`.

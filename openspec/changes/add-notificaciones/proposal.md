# Proposal

## Why

`postulaciones` dispara una notificación en cada cambio de estado, pero el envío confiable de correo (reintentos sin duplicar, cola) es una responsabilidad propia que no debe vivir en el módulo de dominio que la dispara.

## What Changes

- Un correo al voluntario por cada cambio de estado de su postulación, con garantía de un solo envío aunque el intento se reintente.
- El envío se procesa en una cola (Worker con Redis/BullMQ, según `mvp1-alcance-y-flujos.md` sección 6), no de forma síncrona en la petición que cambia el estado.

## Capabilities

### New Capabilities
- `notificaciones`: envío de correos por cambio de estado de postulación, con entrega idempotente vía cola.

### Modified Capabilities
(ninguna)

## Impact

- **Backend**: nuevo componente Worker, consume eventos que dispara `postulaciones`. Usa Redis solo para esta cola (el único uso de Redis previsto en el MVP 1).
- Requiere un proveedor de correo (decisión técnica pendiente, no bloquea el spec).

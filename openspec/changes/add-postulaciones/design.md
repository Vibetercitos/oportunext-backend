# Design

## Context

Depende de `perfiles` (perfil completo, datos a mostrar al gestor) y `convocatorias/publicacion` (convocatoria vigente, organización dueña). Dispara eventos que consume `notificaciones`.

## Goals / Non-Goals

**Goals:**
- Que la restricción "no postular dos veces" sea imposible de violar aunque falle una validación de aplicación (garantizarla también a nivel de base de datos).
- Que el disparo de notificación no acople `postulaciones` a cómo se envía el correo.

**Non-Goals:**
- El contenido o la plantilla del correo (capability `notificaciones`).
- Matching/recomendación de postulantes (MVP 2).

## Decisions

### Restricción única a nivel de base de datos, no solo de aplicación
Índice único en `(convocatoria_id, voluntario_id)` en la tabla `postulaciones`, además de la validación en el caso de uso.

**Por qué:** una validación solo en el caso de uso es vulnerable a condiciones de carrera (dos requests simultáneas del mismo voluntario a la misma convocatoria). El índice único en la base de datos es la garantía real; el caso de uso solo da el mensaje de error legible antes de llegar ahí.

### Cambio de estado publica un evento de dominio, no llama directo al adaptador de correo
`postulaciones` emite un evento `PostulacionCambioEstado` (en proceso, vía el bus de eventos de Nest o un `EventEmitterPort`); `notificaciones` lo escucha y encola el envío.

**Por qué:** mantiene el límite hexagonal — `postulaciones` no debería saber que existe un worker, una cola o un proveedor de correo. Si en el futuro se agregan más efectos al cambio de estado (ej. una métrica), se suscriben al mismo evento sin tocar este módulo.

### Acceso del gestor al perfil/CV vía el puerto público de `perfiles`
`postulaciones` no lee la tabla `perfiles` directamente — llama al puerto público que expone esa capability, pasándole la autorización ya resuelta (es postulante de una convocatoria de esta organización).

**Por qué:** respeta el límite hexagonal entre módulos (mismo patrón que `moderacion` → `convocatorias/publicacion` en el design de esa capability).

## Riesgos / Trade-offs

- **[Riesgo]** El evento de cambio de estado se pierde si el proceso cae justo después de guardar el nuevo estado y antes de publicar el evento → **[Mitigación]** fuera del detalle de este change: se documenta como asunción, y `notificaciones` puede optar por un patrón outbox si la confiabilidad resulta insuficiente en pruebas.

## Migration Plan

1. Migración TypeORM: tabla `postulaciones` con índice único `(convocatoria_id, voluntario_id)`.
2. Sin datos previos que migrar.
3. Rollback: `npm run migration:revert`.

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

### Contrato de la API
Esta sección es la fuente de verdad del contrato con `oportunext-frontend`: sus handlers de MSW la siguen.

**Convenciones:**
- Cuerpos en JSON con campos en camelCase.
- El access token viaja en `Authorization: Bearer <token>`.
- Roles autorizados: `volunteer` para autogestión de postulaciones; `manager` para revisar y gestionar postulantes de sus convocatorias.
- Errores: `{ statusCode, code, message, fields? }`.

**Endpoints:**

| Endpoint | Acceso | Cuerpo / query | Éxito | Errores propios |
|---|---|---|---|---|
| `POST /convocatorias/:id/postulaciones` | `volunteer` | — | 201 `{ id, opportunityId, volunteerId, status, createdAt }` | 400 `PROFILE_INCOMPLETE`, 409 `APPLICATION_DUPLICATE`, 404 `OPPORTUNITY_NOT_FOUND` |
| `GET /postulaciones/mias` | `volunteer` | `?page&pageSize` | 200 página de `ApplicationView` | 401 `UNAUTHENTICATED`, 403 `FORBIDDEN` |
| `PATCH /postulaciones/:id/retirar` | `volunteer` | — | 200 `ApplicationView` | 400 `APPLICATION_ALREADY_RESOLVED`, 404 `NOT_FOUND` |
| `GET /convocatorias/:id/postulantes` | `manager` | `?page&pageSize` | 200 página de `ApplicantView` | 403 `FORBIDDEN`, 404 `NOT_FOUND` |
| `PATCH /postulaciones/:id/estado` | `manager` | `{ status: 'in_review' \| 'accepted' \| 'rejected' }` | 200 `ApplicationView` | 400 `INVALID_STATUS_TRANSITION`, 403 `FORBIDDEN`, 404 `NOT_FOUND` |

## Riesgos / Trade-offs

- **[Riesgo]** El evento de cambio de estado se pierde si el proceso cae justo después de guardar el nuevo estado y antes de publicar el evento → **[Mitigación]** fuera del detalle de este change: se documenta como asunción, y `notificaciones` puede optar por un patrón outbox si la confiabilidad resulta insuficiente en pruebas.

## Migration Plan

1. Migración TypeORM: tabla `postulaciones` con índice único `(convocatoria_id, voluntario_id)`.
2. Sin datos previos que migrar.
3. Rollback: `npm run migration:revert`.

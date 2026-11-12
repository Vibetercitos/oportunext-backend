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
Índice único en `(opportunity_id, volunteer_id)` en la tabla `applications`, además de la validación en el caso de uso.

**Por qué:** una validación solo en el caso de uso es vulnerable a condiciones de carrera (dos requests simultáneas del mismo voluntario a la misma convocatoria). El índice único en la base de datos es la garantía real; el caso de uso solo da el mensaje de error legible antes de llegar ahí.

### Cambio de estado publica un evento de dominio, no llama directo al adaptador de correo
`postulaciones` emite un evento `PostulacionCambioEstado` (en proceso, vía el bus de eventos de Nest o un `EventEmitterPort`); `notificaciones` lo escucha y encola el envío.

**Por qué:** mantiene el límite hexagonal — `postulaciones` no debería saber que existe un worker, una cola o un proveedor de correo. Si en el futuro se agregan más efectos al cambio de estado (ej. una métrica), se suscriben al mismo evento sin tocar este módulo.

### Acceso del gestor al perfil/CV vía el puerto público de `perfiles`
`postulaciones` no lee la tabla `perfiles` directamente — llama al puerto público que expone esa capability, pasándole la autorización ya resuelta (es postulante de una convocatoria de esta organización).

**Por qué:** respeta el límite hexagonal entre módulos (mismo patrón que `moderacion` → `convocatorias/publicacion` en el design de esa capability).

### Contrato con convocatorias
`OpportunityPort` permite leer `{ id, organizationId, status, acceptsApplications, organizationIsActive, title, organizationName, category }` por ID o por lote. `Postular` exige `published`, `acceptsApplications` y organización activa. Listar postulantes, cambiar estado y entregar CV exigen que `organizationId` coincida con el `orgId` del gestor. `ApplicationOpportunityAdapter` obtiene estos datos de los puertos públicos de convocatorias. El módulo de postulaciones no lee sus tablas directamente.

### Conteos y datos de la lista
Un `ApplicationCountPort` público devuelve por lote `{ opportunityId, total, pendingReview }` para las convocatorias del gestor. `total` excluye retiradas; `pendingReview` cuenta las que siguen en `submitted`. El listado propio devuelve, además del estado y fechas, un resumen de solo lectura de la convocatoria con título, organización y categoría. La vista de detalle toma ubicación, descripción, galería, cronograma y cupos de la API de convocatoria de Shamir mediante `opportunityId`.

### Auditoría del perfil y CV
Al listar postulantes se registra `profile.access_granted` por perfil expuesto o `profile.access_denied` si la convocatoria no pertenece al gestor. Después de verificar que el gestor pertenece a la organización dueña y que el voluntario postuló, se obtiene la URL firmada de S3 y se registra `cv.access_granted`. Un intento sin esa relación se deniega y registra `cv.access_denied` mediante `AuditLogPort`. Nunca se guarda la URL firmada en el evento.

### Contrato de la API
Todas las rutas, campos y estados en código usan inglés. El token va en `Authorization: Bearer <token>`; los errores siguen `{ statusCode, code, message, fields? }`.

| Endpoint | Acceso | Cuerpo / query | Éxito | Errores propios |
|---|---|---|---|---|
| `POST /opportunities/:id/applications` | `volunteer` | — | 201 `{ id, opportunityId, volunteerId, status, createdAt }` | 400 `PROFILE_INCOMPLETE`, 404 `OPPORTUNITY_NOT_FOUND`, 409 `APPLICATION_DUPLICATE` |
| `GET /applications/mine` | `volunteer` | `?page&pageSize&filter=all\|active\|resolved` | 200 página de `{ id, opportunityId, status, createdAt, updatedAt, opportunity: { title, organizationName, category } }` más `counts: { all, active, resolved, accepted }` | 401, 403 |
| `GET /opportunities/:id/applications/mine` | `volunteer` | — | 200 `{ application: { id, status } \| null }` | 401, 403 |
| `PATCH /applications/:id/withdraw` | `volunteer` | — | 200 postulación actualizada | 400 `APPLICATION_ALREADY_RESOLVED`, 404 `NOT_FOUND` |
| `GET /opportunities/:id/applicants` | `manager` dueño | `?page&pageSize` | 200 página de postulantes y perfil sin URL de CV | 403 `FORBIDDEN`, 404 `NOT_FOUND` |
| `GET /applications/:id/applicant` | `manager` dueño | — | 200 postulación y perfil sin URL de CV | 403 `FORBIDDEN`, 404 `NOT_FOUND` |
| `GET /applications/:id/cv-url` | `manager` dueño | — | 200 `{ url, expiresAt }` si hay CV | 403 `FORBIDDEN`, 404 `NOT_FOUND` |
| `PATCH /applications/:id/status` | `manager` dueño | `{ status: 'in_review' \| 'accepted' \| 'rejected' }` | 200 postulación actualizada | 400 `INVALID_STATUS_TRANSITION`, 403 `FORBIDDEN`, 404 `NOT_FOUND` |

## Riesgos / Trade-offs

- **[Riesgo]** La cola Redis puede perder un job antes de procesarlo → **[Mitigación]** el cambio de estado y el evento se guardan en una misma transacción PostgreSQL; el worker reconcilia el outbox con Redis.

## Migration Plan

1. Migración TypeORM: tabla `applications` con índice único `(opportunity_id, volunteer_id)`.
2. Sin datos previos que migrar.
3. Rollback: `npm run migration:revert`.

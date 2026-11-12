# Design

## Context

`identidad`, `postulaciones` y `moderacion` necesitan registrar hechos auditables. El panel de administración lee los eventos relacionados con un usuario. La API y Railway capturan la salida estándar.

## Goals / Non-Goals

**Goals:**
- Un contrato `AuditLogPort` estable entre módulos.
- Persistir quién hizo qué, sobre qué recurso, cuándo y con qué resultado.
- Mostrar eventos útiles en consola sin exponer datos sensibles.

**Non-Goals:**
- Analítica o métricas del administrador.
- Registrar cuerpos HTTP completos, CVs o URLs prefirmadas.

## Decisions

### Puerto y modelo

`AuditLogPort.record` recibe `{ actorId, actorRole, action, resourceType, resourceId, outcome, metadata? }`; el repositorio asigna id y fecha. `metadata` se filtra a una lista explícita de claves seguras (`reason`, `organizationId`, `opportunityId`, `applicationId`, `userId`). `actorId` puede ser `null` para denegaciones previas a la autenticación. Las acciones usan nombres en inglés, como `user.deactivated`, `organization.activated`, `report.upheld`, `opportunity.removed`, `profile.access_granted`, `profile.access_denied`, `cv.access_granted` y `cv.access_denied`.

El puerto lo implementa un repositorio adaptador con mapper. La entidad `AuditLogOrmEntity` modela solo la tabla. La tabla es append-only desde la aplicación: no hay endpoint para editar o eliminar eventos.

### Persistencia y consola

El registro exitoso emite una línea JSON mediante `Logger` con id del evento, acción, tipo e id del recurso, resultado, actor y fecha. Se excluyen `metadata` y datos personales de la línea de consola. Una falla de escritura se propaga: la aplicación no informa que una acción fue auditada si no quedó persistida. Las acciones administrativas escriben el evento en la misma transacción que el cambio de estado.

### Lectura para el panel

`GET /admin/users/:id/audit?page=1&pageSize=20` devuelve eventos donde el usuario es actor o recurso `user`, `profile` o `cv`, ordenados del más reciente al más antiguo. Requiere rol `admin`; `pageSize` máximo 100. La respuesta es `{ items, total, page, pageSize }`, con cada item `{ id, actorId, actorRole, action, resourceType, resourceId, outcome, occurredAt, metadata }`. El adaptador de escritura filtra `metadata` a claves seguras antes de persistirla.

### Contrato de la API

| Endpoint | Acceso | Cuerpo / query | Éxito | Errores propios |
|---|---|---|---|---|
| `GET /admin/users/:id/audit` | `admin` | `?page&pageSize` | 200 página de eventos de auditoría | 400 `VALIDATION_ERROR`, 403 `FORBIDDEN`, 404 `NOT_FOUND` |

## Riesgos / Trade-offs

- Los eventos de acciones previas al inicio de sesión no tienen `actorId`; se conserva acción, recurso y resultado sin almacenar IP ni credenciales.
- La salida estándar puede ser retenida por el proveedor; por eso no contiene `metadata` ni correo, documento, token o URL firmada.

## Migration Plan

1. Crear `audit_logs` con índices por `(actor_id, occurred_at)` y `(resource_type, resource_id, occurred_at)`.
2. No migrar datos anteriores: la auditoría empieza al desplegar este change.
3. Revertir solo en entornos de desarrollo; en producción se preservan los eventos por trazabilidad.

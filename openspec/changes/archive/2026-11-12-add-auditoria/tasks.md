# Tasks

## 1. Contrato y dominio

- [x] 1.1 Definir `AuditLogPort` y las acciones de acceso a perfil y CV en inglés.
- [x] 1.2 Probar la validación de metadatos permitidos y que los eventos no contienen secretos.

## 2. Persistencia

- [x] 2.1 Implementar repositorio adaptador y `AuditLogOrmEntity`.
- [x] 2.2 Crear la migración de `audit_logs` e índices y verificar `migration:run` y `migration:revert` en desarrollo.

## 3. Integraciones

- [x] 3.1 Registrar activación y desactivación de usuarios y organizaciones en la misma transacción que la acción.
- [x] 3.2 Integrar registro de acceso permitido y denegado a perfiles y CVs en postulaciones.
- [x] 3.3 Exponer el puerto para resoluciones y bajas de moderación.
- [x] 3.4 Emitir la línea JSON segura en consola después de persistir el evento.

## 4. Lectura y verificación

- [x] 4.1 Implementar `GET /admin/users/:id/audit` con paginación y autorización de administrador.
- [x] 4.2 Probar registro administrativo, acceso a CV, denegación y lectura de eventos por usuario.

> Verificado con `migration:run` y `migration:revert` en una base temporal aislada dentro del Postgres de Railway development; la base existente no se modificó.

## Workflow follow-up

- Archivar el change después de implementar y verificar sus tareas.

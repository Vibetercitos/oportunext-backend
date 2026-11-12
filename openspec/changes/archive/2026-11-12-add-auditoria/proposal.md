# Proposal

## Why

Las acciones administrativas y el acceso a CVs requieren trazabilidad. Moderación también necesita un puerto compartido para registrar resoluciones y bajas sin depender de la persistencia de auditoría.

## What Changes

- Registrar activaciones y desactivaciones de usuarios y organizaciones, resoluciones de denuncias, bajas de convocatorias y accesos permitidos o denegados a CVs.
- Exponer el historial relevante en el detalle de usuario del panel de administración.
- Emitir un evento estructurado a la salida estándar cuando se registra una acción, apto para la consola local y los logs de Railway.

## Capabilities

### New Capabilities
- `auditoria`: registro, consulta y salida estructurada de eventos auditables.

### Modified Capabilities
- `identidad`: registra acciones administrativas.
- `postulaciones`: registra acceso a CVs y denegaciones.
- `moderacion`: registra resoluciones y bajas a través del puerto público.

## Impact

- Nueva tabla `audit_logs` y módulo `audit` con `AuditLogPort` público.
- Endpoint privado para el historial del detalle de usuario.
- Se registra solo información mínima; no se incluyen CVs, URLs firmadas, tokens, contraseñas ni datos de ubicación precisa.

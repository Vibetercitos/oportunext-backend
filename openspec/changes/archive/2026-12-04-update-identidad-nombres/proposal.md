# Proposal

## Why

El registro pide solo correo, contraseña y consentimiento; los nombres y apellidos viven en `profiles`. Por eso un voluntario que todavía no guardó su perfil no tiene nombre, y un **gestor nunca lo tiene**: el administrador lo crea solo con su correo y los gestores no tienen perfil. El panel de administración muestra `displayName: null`, los correos no pueden saludar por el nombre y el historial de postulaciones que viene después (plan de corrección, P1-f) solo podría mostrar correos. Es el change C6 de `oportunext-arquitectura/docs/investigacion/plan-correccion-datos.md`.

## What Changes

- Los nombres y apellidos pasan a ser datos de la **cuenta** (`users.first_name`, `users.last_name`), no del perfil.
- **Registro:** pide nombres y apellidos, obligatorios.
- **Alta de organización:** pide los nombres y apellidos del gestor, obligatorios.
- **Primer administrador:** la semilla toma `ADMIN_FIRST_NAME` y `ADMIN_LAST_NAME`, opcionales.
- **Sesión actual y login:** devuelven `firstName`, `lastName` y `needsName` (verdadero si a la cuenta le falta alguno).
- **Nuevo `PATCH /auth/me`:** cualquier usuario autenticado cambia sus nombres y apellidos. Es lo que usa la interfaz para completar el nombre de las cuentas que no lo tienen.
- **Perfil:** `PUT /perfil` ya no exige nombres. Si llegan (el frontend actual los envía), actualizan la cuenta. `GET /perfil` y la vista del gestor leen los nombres de la cuenta. La completitud sigue exigiéndolos.
- **Listados del administrador:** `displayName` sale de la cuenta, así que los gestores también tienen nombre.
- **Migración:** copia los nombres de los perfiles a las cuentas. Las cuentas sin perfil quedan sin nombre hasta que lo completen.

## Capabilities

### New Capabilities

### Modified Capabilities
- `identidad`: registro con nombres, sesión con nombres, nombre de la cuenta editable, semilla con nombres.
- `organizaciones`: el alta pide los nombres del gestor.
- `perfiles`: los nombres dejan de ser mínimos duros del perfil y se leen de la cuenta.

## Impact

- Base de datos: migración `MoveNamesToUsers` (columnas nuevas en `users`; `profiles.first_name` y `last_name` pasan a ser nulas y se siguen escribiendo hasta la contracción).
- Módulo `identity`: `User`, esquemas, `RegisterVolunteer`, `CreateOrganization`, `SeedFirstAdmin`, `SessionUser`, servicio nuevo `AccountNames` (exportado) y `RenameOwnAccount`.
- Módulo `profile`: importa `IdentityModule` para leer y renombrar por el servicio público `AccountNames`; el dominio deja de validar nombres.
- API: cambios aditivos en las respuestas; `firstName` y `lastName` nuevos y obligatorios en `POST /auth/register` y `POST /admin/organizations`.
- **Orden de despliegue:** primero el frontend (que ya envía los nombres; el backend actual los ignora porque zod descarta los campos desconocidos), después el backend.
- Contracción posterior (otro change): eliminar `profiles.first_name` y `last_name` y hacer `NOT NULL` los de `users` cuando no queden cuentas sin nombre.

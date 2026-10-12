# Proposal

## Why

OportuNext tiene 3 roles (voluntario, gestor, administrador) que necesitan registrarse, iniciar sesión y operar solo dentro de lo que su rol permite, y el administrador necesita gestionar las organizaciones piloto y sus cuentas. Es la Iteración 0 ("Fundaciones") del MVP 1: ningún otro módulo (perfiles, convocatorias, postulaciones, moderación) se puede construir sin saber quién hace la petición, con qué rol y de qué organización.

## What Changes

- Registro de voluntarios con consentimiento de datos, registrando la fecha y la versión del texto aceptado (F1). El registro no inicia sesión.
- Política de contraseña (entre 10 caracteres y 72 bytes) y normalización del correo.
- Login con correo y contraseña para los 3 roles: devuelve un access token de 15 minutos, un refresh token de 7 días, el rol y la organización.
- Renovación de sesión con rotación del refresh token y detección de reuso.
- Consulta de la sesión actual (identificador, correo, rol y organización).
- Autorización por rol, con todos los endpoints protegidos por defecto salvo los declarados públicos.
- Definición de la primera contraseña (cuentas de gestor creadas por el administrador, enlace de 72 horas) y recuperación de contraseña (enlace de 30 minutos), ambos de un solo uso.
- Cierre de sesión que revoca el refresh token.
- Límite de intentos en los endpoints de credenciales.
- Creación del primer administrador con una semilla inicial; en el MVP 1 no se crean administradores desde la aplicación.
- Alta de organización piloto con su gestor; listado, activación y desactivación de organizaciones (F14).
- Listado, activación y desactivación de cuentas de voluntarios y gestores (F14).
- Desactivar una organización o una cuenta revoca sus sesiones.

## Capabilities

### New Capabilities
- `identidad`: cuentas de usuario, registro, inicio y renovación de sesión, recuperación de contraseña, autorización por rol y gestión de cuentas de usuario por el administrador.
- `organizaciones`: alta de organizaciones piloto con su gestor, y su activación y desactivación por el administrador.

### Modified Capabilities
(ninguna — son las primeras capabilities del proyecto)

## Impact

- **Backend**: un solo módulo hexagonal, `identity` (`src/modules/identity`), implementa las dos capabilities. Un módulo compartido de seguridad (guard global de autenticación y de roles) lo usan todos los módulos. Migraciones de usuarios, organizaciones, refresh tokens y tokens de acción de cuenta.
- **Otros módulos**: los casos de uso reciben un `Actor` (`userId`, `role`, `orgId`) en lugar de leer el token. `convocatorias/busqueda` deja fuera las convocatorias de organizaciones desactivadas (ver `add-convocatorias-busqueda`).
- **Infraestructura**: proveedor de correo para los enlaces (ya previsto en la arquitectura del MVP 1) y variables de entorno para el secreto JWT, la versión del consentimiento y la semilla del administrador. No usa Redis.
- **Frontend** (`oportunext-frontend`): `autenticacion` consume `identidad`; `panel-admin` consume `identidad` y `organizaciones`.

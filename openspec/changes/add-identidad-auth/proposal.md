# Proposal

## Why

OportuNext tiene 3 roles (voluntario, gestor, administrador) que necesitan registrarse, iniciar sesión y operar solo dentro de lo que su rol permite. Es la Iteración 0 ("Fundaciones") del plan de entregas del MVP 1: sin autenticación no se puede construir ningún otro módulo (perfiles, convocatorias, postulaciones dependen de saber quién hace la petición y con qué rol).

## What Changes

- Registro de voluntarios con consentimiento de datos (F1).
- Login con email y contraseña para los 3 roles, devolviendo un access token y un refresh token.
- Autorización basada en roles (`voluntario`, `gestor`, `administrador`) en cada endpoint protegido.
- Set password: definir contraseña por primera vez (lo usan las cuentas de gestor y administrador, que el administrador crea sin que el usuario elija contraseña en el registro — ver F14/A1).
- Forgot password: recuperación de contraseña por correo.
- Refresh token: renovar el access token sin pedir credenciales de nuevo.
- Logout con blacklist de tokens: invalidar un refresh token (y opcionalmente el access token vigente) antes de su expiración natural.
- Activación/desactivación de cuentas por el administrador (F14) se apoya en este módulo: una cuenta desactivada no puede completar login ni refrescar su token.
- Alta de organización piloto y su gestor por el administrador (A1).
- Panel de administración — organizaciones: listar, activar/desactivar (F14).
- Panel de administración — usuarios: listar, activar/desactivar (F14).
- Acceso al panel de administración restringido al rol `administrador`.

## Capabilities

### New Capabilities
- `identidad`: registro, login, roles, set password, forgot password, refresh token, blacklist (logout/revocación), y el panel de administración de organizaciones y usuarios (F14), para los 3 roles de OportuNext.

### Modified Capabilities
(ninguna — es la primera capability del proyecto)

## Impact

- **Backend** (`oportunext-backend`): nuevo módulo `identidad` (dominio + casos de uso + adaptadores HTTP y de persistencia), guard/decorator de roles reutilizable por el resto de módulos, migración de las tablas de usuario/organización y de tokens revocados.
- **Infraestructura**: necesita un mecanismo de blacklist de tokens (ver `design.md` para la decisión entre Postgres y Redis) y un proveedor de correo para forgot password (ya previsto en la arquitectura del MVP 1 para las notificaciones de postulación).
- **Frontend** (`oportunext-frontend`): no es parte de este change — se propone por separado como `autenticacion` cuando este backend esté listo, consumiendo estos endpoints.
- No afecta ninguna capability existente porque es la primera.

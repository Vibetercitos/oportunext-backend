# Design

## Context

Primer módulo de dominio del backend (Iteración 0). No hay nada de lo que depender todavía dentro del proyecto, pero sí hay decisiones de arquitectura ya tomadas que este módulo debe respetar: hexagonal estricta (dominio sin NestJS/TypeORM), `synchronize` siempre desactivado (toda tabla nueva va por migración), y Redis reservado solo para la cola de notificaciones de BullMQ (sección 6 de `mvp1-alcance-y-flujos.md`) — no asumir que está libre para otros usos como cache de sesión.

## Goals / Non-Goals

**Goals:**
- Dejar un guard de roles reutilizable por todos los módulos futuros (Perfiles, Convocatorias, Postulaciones, Moderación), ya que todos dependen de saber el rol del usuario autenticado.
- Minimizar la superficie de ataque de credenciales (hash de contraseña, tokens de un solo uso con expiración corta).

**Non-Goals:**
- Login social / OAuth con terceros (no está en el alcance del MVP 1).
- Multi-factor authentication.
- Múltiples roles por usuario (cada cuenta tiene exactamente un rol).

## Decisions

### Access token JWT + refresh token opaco persistido en Postgres
Access token: JWT firmado (HS256), payload mínimo (`sub`, `role`, `exp`), TTL corto (15 min). Refresh token: string aleatorio opaco (no JWT), hasheado antes de guardarlo, en una tabla `refresh_tokens` (Postgres) con `userId`, `tokenHash`, `expiresAt`, `revokedAt`.

**Por qué:** el access token corto y stateless evita tener que consultar la base de datos en cada petición protegida (el guard solo verifica la firma). El refresh token sí necesita ser revocable (logout, desactivación de cuenta, reset de contraseña), así que vive en Postgres en vez de ser un JWT — un JWT de refresh no se puede invalidar sin mantener igual una lista de revocados.

**Alternativa descartada:** refresh token también como JWT con blacklist en Redis. Se descarta para el MVP 1 porque `mvp1-alcance-y-flujos.md` (sección 6, "Impacto en la arquitectura") ya fija que Redis es "solo la cola de notificaciones", y sumarle otro uso es una decisión de infraestructura que no corresponde a este change. Postgres ya es la base de datos del proyecto; una tabla más con un índice por `tokenHash` es más que suficiente a la escala de un piloto con un número acotado de organizaciones piloto y sus voluntarios (ver roles en la sección 2 del mismo documento).

### La "blacklist" es la tabla de refresh tokens revocados, no una blacklist de access tokens
"Logout" y "desactivar cuenta" revocan el refresh token (`revokedAt` seteado); no implementan una blacklist de access tokens en tiempo real.

**Por qué:** el access token vive como máximo 15 minutos. Revocar el refresh token impide renovar la sesión más allá de ese margen. Implementar invalidación instantánea de access tokens requeriría una consulta (DB o cache) en cada request protegido, perdiendo la ventaja de un JWT stateless, para cubrir una ventana de exposición de minutos que ya es aceptable para el alcance del piloto.

**Trade-off aceptado:** un access token robado sigue siendo válido hasta por 15 minutos después del logout o la desactivación. Documentado en el spec (`Desactivación de cuenta revoca sus sesiones`) para que no sea una sorpresa.

### Hash de contraseña con bcrypt
Se usa `bcrypt` (cost factor 12) para contraseñas, set-password tokens y reset tokens se guardan ya hasheados (no en texto plano) igual que la contraseña.

**Por qué:** es el estándar más usado en el ecosistema Node/Nest, sin dependencias nativas problemáticas para desplegar en el contenedor de Railway. Argon2id es la recomendación más reciente de OWASP, pero agrega un binding nativo (`argon2`) que puede complicar el build multi-stage del Dockerfile actual; se puede migrar más adelante si hace falta, sin cambiar el spec (es un detalle de implementación).

### Tokens de set-password y de recuperación de contraseña comparten una tabla
Una sola tabla `account_action_tokens` (`userId`, `tokenHash`, `type`: `set_password` | `password_reset`, `expiresAt`, `usedAt`) cubre ambos flujos (F-requirement "Set password" y "Recuperación de contraseña").

**Por qué:** son el mismo patrón (token de un solo uso, enviado por correo, con expiración) con un `type` que distingue el texto del correo y la pantalla de destino. Una tabla separada por tipo sería duplicar el mismo esquema sin necesidad.

### Rol como columna enum en la tabla de usuario
`role: 'voluntario' | 'gestor' | 'administrador'` como columna, no una tabla de roles aparte.

**Por qué:** el MVP 1 no tiene roles dinámicos ni un usuario con más de un rol — una tabla de roles/permisos sería una abstracción sin caso de uso real todavía.

### Estado activo/inactivo como columna booleana en usuario y organización
`isActive: boolean` en `User` y en `Organization`, en vez de un historial de estados.

**Por qué:** el requirement solo pide poder activar/desactivar (reversible, sin flujo de aprobación de varios pasos — ver `mvp1-alcance-y-flujos.md` sección 3.4). Un booleano es suficiente; un historial de cambios de estado sería trazabilidad adicional no pedida por el spec para el MVP 1 (se puede cubrir después con un log de auditoría genérico, igual que el acceso a CVs).

## Riesgos / Trade-offs

- **[Riesgo]** Fuerza bruta sobre login y forgot-password → **[Mitigación]** rate limiting por IP/cuenta en esos endpoints (NestJS Throttler), fuera del detalle de este spec pero a incluir en tasks.
- **[Riesgo]** Secreto JWT comprometido invalida todos los access tokens emitidos → **[Mitigación]** el secreto vive como variable de entorno (ya el patrón del proyecto, ver `ConfigService` en `app.module.ts`), nunca en el repo.
- **[Riesgo]** Ventana de hasta 15 min donde un access token revocado sigue siendo válido (ver decisión de blacklist) → **[Mitigación]** aceptado para el MVP 1; documentado en el spec para que no sea sorpresa en QA.

## Migration Plan

1. Migración TypeORM: tablas `users`, `organizations`, `refresh_tokens`, `account_action_tokens`.
2. No hay datos previos que migrar (módulo nuevo).
3. Rollback: revertir la migración (`npm run migration:revert`) — no hay dependientes todavía porque es el primer módulo.

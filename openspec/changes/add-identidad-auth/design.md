# Design

## Context

Ver `proposal.md` (Why). Es el primer módulo del backend (Iteración 0) y debe respetar las decisiones ya tomadas: arquitectura hexagonal con las convenciones de `openspec/config.yaml`, `synchronize` siempre desactivado (toda tabla nueva va por migración) y Redis reservado solo para la cola de notificaciones (`mvp1-alcance-y-flujos.md`, sección 6). Las capabilities `identidad` y `organizaciones` se especifican por separado, pero las implementa **un solo módulo de código**, `identity` (`src/modules/identity`).

## Goals / Non-Goals

**Goals:**
- Que todos los módulos reciban el usuario autenticado de la misma forma (un `Actor`), sin leer el token.
- Minimizar la exposición de credenciales y sesiones, considerando que el frontend guarda el refresh token en `localStorage`.

**Non-Goals:**
- Login social / OAuth y autenticación multifactor.
- Más de un rol por usuario.
- Verificación del correo del voluntario (pospuesta, ver Open Questions).
- Crear cuentas de administrador desde la aplicación.
- Más de un gestor por organización y agregar gestores a una organización existente.
- Cerrar todas las sesiones de una cuenta a pedido del usuario.

## Decisions

### Un módulo de código, dos capabilities
`identidad` (cuentas y sesión) y `organizaciones` (alta y estado de organizaciones) tienen specs separadas, pero comparten el módulo `identity`.

**Por qué:** desactivar una organización revoca las sesiones de sus gestores y el login revisa el estado de la organización. Dentro del mismo módulo es una sola transacción, sin puertos entre módulos ni cambios en el C4. Si las organizaciones llegan a autogestionarse (DA-08), el módulo se puede separar sin cambiar las specs.

**Alternativa descartada:** un módulo `organizaciones` propio. Agrega un puerto y un evento entre módulos para el MVP 1 sin un beneficio inmediato.

### Access token JWT con datos mínimos
JWT firmado con HS256, vigente 15 minutos, con `sub`, `role` y `orgId` (solo para gestores). La verificación acepta únicamente HS256. Un adaptador de entrada del módulo compartido de seguridad convierte el token en un `Actor { userId, role, orgId }` que reciben los casos de uso.

**Por qué:** el guard solo verifica la firma, sin consultar la base de datos, y los módulos de convocatorias y postulaciones obtienen la organización del gestor sin un puerto adicional. Fijar el algoritmo evita aceptar tokens sin firma (`alg: none`).

**Alternativa descartada:** buscar la organización en la base de datos en cada petición. Siempre está al día, pero suma una consulta por petición; con `orgId` en el token el desfase máximo es de 15 minutos y se corrige al renovar.

### Refresh token opaco con rotación y margen de gracia
Refresh token aleatorio, guardado con hash en la tabla `refresh_tokens` (`user_id`, `family_id`, `token_hash`, `expires_at`, `replaced_at`, `revoked_at`), vigente 7 días. Cada renovación emite uno nuevo en la misma familia y marca el anterior como reemplazado. Un token reemplazado se acepta durante 30 segundos; después, su uso revoca la familia y todas las sesiones de la cuenta.

**Por qué:** el frontend guarda el refresh token en `localStorage`; si se roba, la rotación limita su vida útil y la detección de reuso lo invalida. El margen de 30 segundos evita deslogueos cuando dos pestañas renuevan casi al mismo tiempo.

**Alternativas descartadas:** sin rotación (un token robado sirve 7 días) y refresh token JWT con lista de revocación en Redis (Redis está reservado para la cola de notificaciones).

### Sin lista de revocación de access tokens
Cerrar sesión o desactivar una cuenta revoca los refresh tokens; el access token vigente sigue siendo válido hasta su expiración.

**Por qué:** invalidarlos al instante obligaría a consultar la base de datos en cada petición, perdiendo la ventaja del token sin estado, para cubrir una ventana de hasta 15 minutos. El trade-off queda explícito en la spec.

### Contraseñas
bcrypt con costo 12. Política de 10 caracteres a 72 bytes (bcrypt ignora lo que pase de 72 bytes). Si el correo no existe, el login compara contra un hash ficticio para que el tiempo de respuesta no revele si la cuenta existe.

**Por qué bcrypt y no Argon2id:** Argon2id es la recomendación más reciente de OWASP, pero agrega un binding nativo que complica el build multi-stage del Dockerfile. Se puede migrar después sin cambiar la spec.

### Tokens de acción de cuenta en una sola tabla
`account_action_tokens` (`user_id`, `token_hash`, `type`: `set_password` | `password_reset`, `expires_at`, `used_at`). La primera contraseña vence a las 72 horas y la recuperación a los 30 minutos. La recuperación también sirve a una cuenta sin contraseña, así un gestor cuyo enlace venció no queda bloqueado.

### Consentimiento con versión
`users.consent_accepted_at` y `users.consent_version`. La versión vigente se configura con la variable de entorno `CONSENT_VERSION`; el registro debe enviar exactamente esa versión.

**Por qué:** es la evidencia que exige la Ley N.º 29733: qué texto aceptó la persona y cuándo.

### Módulo compartido de seguridad, privado por defecto
`SecurityModule` (fuera de `identidad`) registra guards globales: autenticación (todo endpoint es privado salvo los marcados con `@Public()`), roles (`@Roles(...)`) y límite de intentos (`@nestjs/throttler`) en login, recuperación y definición de contraseña. El endpoint de estado del servicio que usa Railway se marca `@Public()`.

**Por qué:** si el guard viviera dentro de `identidad`, todos los módulos dependerían de él. Privado por defecto evita que un endpoint nuevo quede abierto por olvido (ADR-007).

### Primer administrador por semilla
Comando `npm run seed:admin`, que se ejecuta en el despliegue después de las migraciones. Si no existe ningún administrador, crea uno con `ADMIN_EMAIL` y `ADMIN_PASSWORD`; si ya existe, no hace nada.

**Por qué:** sin un primer administrador nadie puede dar de alta organizaciones, y no crear administradores desde la aplicación elimina la necesidad de proteger al último administrador.

**Alternativa descartada:** crear el administrador al arrancar la aplicación; mezcla la inicialización de datos con el arranque del proceso.

### Estado activo y efecto de desactivar
`is_active` en `users` y `organizations`. El login y la renovación revisan la cuenta y, para gestores, su organización. Desactivar una cuenta u organización revoca, en la misma transacción, los refresh tokens afectados. `convocatorias/busqueda` excluye las convocatorias de organizaciones desactivadas leyendo `organizations.is_active` con un JOIN de solo lectura, sin un evento adicional.

**Registro de quién y cuándo:** se cubre con el change `add-auditoria` (ADR-016), compartido con `postulaciones` y `moderacion`.

## Riesgos / Trade-offs

- **[Riesgo]** Refresh token robado mediante XSS en el frontend → **[Mitigación]** rotación con detección de reuso y vigencia de 7 días; el frontend agrega una política de seguridad de contenido.
- **[Riesgo]** Access token válido hasta 15 minutos después de cerrar sesión o desactivar la cuenta → **[Mitigación]** aceptado y documentado en la spec.
- **[Riesgo]** El registro revela que un correo ya existe → **[Mitigación]** aceptado para el piloto; el mensaje no revela el rol ni otros datos.
- **[Riesgo]** Fuerza bruta sobre las credenciales → **[Mitigación]** límite de intentos por IP y por cuenta.
- **[Riesgo]** El límite de intentos se cuenta en memoria por instancia → **[Mitigación]** suficiente con una instancia; pasarlo a Redis si se escala.
- **[Riesgo]** Secreto JWT comprometido → **[Mitigación]** vive en una variable de entorno, nunca en el repositorio.

## Migration Plan

1. Migración `AddIdentidad`: tablas `users` (incluye `consent_accepted_at` y `consent_version`), `organizations`, `refresh_tokens` (incluye `family_id` y `replaced_at`) y `account_action_tokens`.
2. Despliegue: `npm run migration:run` y luego `npm run seed:admin`.
3. Sin datos previos que migrar.
4. Rollback: `npm run migration:revert`; no hay módulos que dependan de estas tablas todavía.

## Open Questions

- Limpieza periódica de refresh tokens y tokens de acción vencidos: con el volumen del piloto la tabla crece poco; se agrega un job si hace falta.
- Límite de intentos distribuido en Redis: solo si la API escala a varias instancias.
- Derechos de acceso y eliminación de datos (Ley N.º 29733): fuera del MVP 1.
- Verificación del correo del voluntario: pospuesta. Retomarla si vuelve el ocultamiento automático por denuncias, si aparecen cuentas falsas que postulan o antes de abrir la plataforma fuera del piloto. Se agrega con una columna `email_verified_at` y un tipo `verify_email` en `account_action_tokens`.

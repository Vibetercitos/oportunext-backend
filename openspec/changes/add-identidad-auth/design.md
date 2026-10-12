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

### Contrato de la API
Esta sección es la fuente de verdad del contrato con `oportunext-frontend`: sus handlers de MSW la siguen.

**Convenciones:**
- Cuerpos en JSON con campos en camelCase. Las tablas usan snake_case y los mappers traducen.
- El access token viaja en `Authorization: Bearer <token>`. El refresh token viaja en el cuerpo, porque el frontend lo guarda en `localStorage` y no hay cookies.
- Roles: `volunteer`, `manager`, `admin`.
- El usuario de la sesión (`SessionUser`) es `{ id, email, role, organization: { id, name } | null }`. Lo devuelven el login y `GET /auth/me`.
- Los listados se paginan con `?page=1&pageSize=20` (máximo 100). Responden `{ items, total, page, pageSize }`.
- Errores: `{ statusCode, code, message, fields? }`, donde `fields` es `[{ field, message }]` y solo aparece en `VALIDATION_ERROR`. El frontend decide qué texto mostrar según `code`; `message` es para desarrolladores.

**Endpoints:**

| Endpoint | Acceso | Cuerpo / query | Éxito | Errores propios |
|---|---|---|---|---|
| `POST /auth/register` | público | `{ email, password, consentAccepted, consentVersion }` | 201, sin cuerpo | 400 `VALIDATION_ERROR`, 400 `CONSENT_VERSION_MISMATCH`, 409 `EMAIL_ALREADY_REGISTERED` |
| `POST /auth/login` | público, limitado | `{ email, password }` | 200 `{ accessToken, refreshToken, user: SessionUser }` | 401 `INVALID_CREDENTIALS`, 429 |
| `POST /auth/refresh` | público | `{ refreshToken }` | 200 `{ accessToken, refreshToken }` | 401 `INVALID_REFRESH_TOKEN` |
| `POST /auth/logout` | público | `{ refreshToken }` | 204 siempre | — |
| `GET /auth/me` | autenticado | — | 200 `SessionUser` | 401 `UNAUTHENTICATED` |
| `POST /auth/verify-link` | público, limitado | `{ token, type: 'set_password' \| 'password_reset' }` | 204 | 400 `INVALID_OR_EXPIRED_LINK`, 429 |
| `POST /auth/set-password` | público, limitado | `{ token, password }` | 204 | 400 `VALIDATION_ERROR`, 400 `INVALID_OR_EXPIRED_LINK`, 429 |
| `POST /auth/forgot-password` | público, limitado | `{ email }` | 202, mismo cuerpo siempre | 429 |
| `POST /auth/reset-password` | público, limitado | `{ token, password }` | 204 | 400 `VALIDATION_ERROR`, 400 `INVALID_OR_EXPIRED_LINK`, 429 |
| `GET /admin/users` | `admin` | `?page&pageSize&role=volunteer\|manager` | 200 página de `{ id, email, role, isActive, organization, createdAt }` | 403 `FORBIDDEN` |
| `PATCH /admin/users/:id/status` | `admin` | `{ isActive }` | 200 `{ id, isActive }` | 403, 404 `NOT_FOUND` |
| `POST /admin/organizations` | `admin` | `{ name, managerEmail }` | 201 `{ id, name, isActive, managers: [{ id, email }] }` | 400, 403, 409 `EMAIL_ALREADY_REGISTERED` |
| `GET /admin/organizations` | `admin` | `?page&pageSize` | 200 página de `{ id, name, isActive, managers, createdAt }` | 403 |
| `PATCH /admin/organizations/:id/status` | `admin` | `{ isActive }` | 200 `{ id, isActive }` | 403, 404 `NOT_FOUND` |
| `GET /health` | público | — | 200 | — |

Además, cualquier endpoint puede responder 400 `VALIDATION_ERROR`, 401 `UNAUTHENTICATED` si es privado, 429 `TOO_MANY_REQUESTS` con `Retry-After` si está limitado, y 500 `INTERNAL_ERROR`.

**Por qué:** backend y frontend se programan en paralelo en dos repositorios. Sin un contrato escrito, los mocks del frontend y la API real divergen y el error aparece recién al integrar. Los códigos de error en inglés permiten que el frontend muestre mensajes distintos, como pedir recargar ante `CONSENT_VERSION_MISMATCH`, sin depender del texto de `message`. Los listados se paginan desde el principio porque pasar de un arreglo a una página después rompería al frontend.

**Alternativa descartada:** generar el contrato con OpenAPI (`@nestjs/swagger`) antes de programar. Se puede agregar al implementar los controllers, para documentar y verificar el contrato, pero no reemplaza acordarlo antes.

### Validación de entrada con Zod
Los cuerpos y parámetros se validan con esquemas de Zod usando el soporte de Standard Schema de Nest 12 (`@Body({ schema })` y `StandardSchemaValidationPipe`). Las reglas de dominio, como la política de contraseña, viven en el dominio y no en el esquema.

**Por qué:** es lo que define la arquitectura del proyecto para los DTO de la API y lo que usa el frontend, así un mismo esquema puede compartirse más adelante. **Alternativa descartada:** `class-validator`, que Nest 12 sigue soportando pero agrega decoradores y clases DTO que el frontend no puede reutilizar.

### Cierre de sesión con el refresh token
`POST /auth/logout` es público, recibe el refresh token y siempre responde 204.

**Por qué:** el access token no identifica la sesión; el refresh token sí. Si el logout exigiera un access token vigente, cerrar sesión con el token ya expirado obligaría a renovar solo para cerrar. Responder siempre 204 permite que el frontend limpie la sesión local sin manejar errores.

### Verificación de enlaces sin consumirlos
`POST /auth/verify-link` comprueba que un enlace esté vigente, sin usar y que sea del tipo indicado. No lo consume. `set-password` acepta solo enlaces `set_password` y `reset-password` solo `password_reset`.

**Por qué:** la spec de `autenticacion` en el frontend no muestra el formulario si el enlace ya no sirve. Sin este endpoint, la persona escribiría su contraseña dos veces para enterarse recién al enviar. El token es aleatorio de 32 bytes, así que verificarlo no permite adivinar otros.

### Enlaces con el token en el fragmento
Los correos enlazan a `${FRONTEND_URL}/set-password#token=<token>` y `${FRONTEND_URL}/reset-password#token=<token>`.

**Por qué:** el fragmento (`#...`) no viaja al servidor que sirve el frontend, así que el token no queda en sus logs ni en el encabezado `Referer`. El frontend lo lee y lo borra de la barra de direcciones al abrir la página.

### Envío de correos
`MailSenderPort` lo implementa un adaptador SMTP (nodemailer). En desarrollo, `docker-compose.dev.yml` levanta Mailpit, que recibe los correos y los muestra en una web local. El correo de primera contraseña se envía después de confirmar la transacción del alta.

**Por qué:** con SMTP, cambiar de proveedor es solo configuración (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `MAIL_FROM`). Enviar después de confirmar evita mandar un enlace para una cuenta que no llegó a crearse. Si el envío falla, la organización queda creada y el gestor usa la recuperación de contraseña, que también sirve a cuentas sin contraseña.

### CORS restringido al frontend
La API acepta peticiones desde el navegador solo del origen configurado en `CORS_ORIGIN`, sin credenciales de cookies y permitiendo el encabezado `Authorization`.

**Por qué:** el frontend y la API viven en dominios distintos. Abrir CORS a cualquier origen permitiría que otro sitio llame a la API con un token robado desde el navegador de la víctima.

### Sin lista de revocación de access tokens
Cerrar sesión o desactivar una cuenta revoca los refresh tokens; el access token vigente sigue siendo válido hasta su expiración.

**Por qué:** invalidarlos al instante obligaría a consultar la base de datos en cada petición, perdiendo la ventaja del token sin estado, para cubrir una ventana de hasta 15 minutos. El trade-off queda explícito en la spec.

### Contraseñas
bcrypt con costo 12, con la librería `bcryptjs` (JavaScript puro). Política de 10 caracteres a 72 bytes (bcrypt ignora lo que pase de 72 bytes). Si el correo no existe, el login compara contra un hash ficticio para que el tiempo de respuesta no revele si la cuenta existe.

**Por qué bcrypt y no Argon2id:** Argon2id es la recomendación más reciente de OWASP, pero sus librerías para Node usan un binding nativo que complica el build multi-stage del Dockerfile. Por la misma razón se usa `bcryptjs` y no el paquete `bcrypt`, que también es nativo. Se puede migrar después sin cambiar la spec.

### Tokens de acción de cuenta en una sola tabla
`account_action_tokens` (`user_id`, `token_hash`, `type`: `set_password` | `password_reset`, `expires_at`, `used_at`). La primera contraseña vence a las 72 horas y la recuperación a los 30 minutos. La recuperación también sirve a una cuenta sin contraseña, así un gestor cuyo enlace venció no queda bloqueado.

### Consentimiento con versión
`users.consent_accepted_at` y `users.consent_version`. La versión vigente se configura con la variable de entorno `CONSENT_VERSION`; el registro debe enviar exactamente esa versión.

**Por qué:** es la evidencia que exige la Ley N.º 29733: qué texto aceptó la persona y cuándo.

### Módulo compartido de seguridad, privado por defecto
`SecurityModule` (fuera de `identidad`) registra guards globales: autenticación (todo endpoint es privado salvo los marcados con `@Public()`), roles (`@Roles(...)`) y límite de intentos (`@nestjs/throttler`) en los endpoints marcados "limitado" en el contrato. El endpoint de estado del servicio que usa Railway se marca `@Public()`. También registra el filtro global que da a todo error el formato del contrato.

Límites iniciales, configurables por variables de entorno: login, 5 intentos por minuto por IP y correo; solicitud de recuperación, 3 cada 15 minutos por IP y correo; verificación de enlace y definición de contraseña, 10 por minuto por IP.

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
- **[Riesgo]** El correo con el enlace de primera contraseña no llega → **[Mitigación]** la organización queda creada y el gestor puede pedir la recuperación de contraseña, que también sirve a cuentas sin contraseña.
- **[Riesgo]** El contrato cambia en un repositorio y no en el otro → **[Mitigación]** la tabla "Contrato de la API" es la única fuente; un cambio de contrato se hace en el mismo change que actualiza esta tabla y se avisa al frontend.

## Migration Plan

1. Migración `AddIdentidad`: tablas `users` (incluye `consent_accepted_at` y `consent_version`), `organizations`, `refresh_tokens` (incluye `family_id` y `replaced_at`) y `account_action_tokens`.
2. Despliegue: `npm run migration:run` y luego `npm run seed:admin`.
3. Sin datos previos que migrar.
4. Rollback: `npm run migration:revert`; no hay módulos que dependan de estas tablas todavía.

## Open Questions

- Proveedor SMTP de producción (por ejemplo Resend, Brevo o Amazon SES): se elige antes del primer despliegue; solo cambia variables de entorno.
- Limpieza periódica de refresh tokens y tokens de acción vencidos: con el volumen del piloto la tabla crece poco; se agrega un job si hace falta.
- Límite de intentos distribuido en Redis: solo si la API escala a varias instancias.
- Derechos de acceso y eliminación de datos (Ley N.º 29733): fuera del MVP 1.
- Verificación del correo del voluntario: pospuesta. Retomarla si vuelve el ocultamiento automático por denuncias, si aparecen cuentas falsas que postulan o antes de abrir la plataforma fuera del piloto. Se agrega con una columna `email_verified_at` y un tipo `verify_email` en `account_action_tokens`.

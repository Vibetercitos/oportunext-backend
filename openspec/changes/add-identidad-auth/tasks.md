# Tasks

## 1. Módulo compartido de seguridad

- [ ] 1.1 `SecurityModule` con guard global de autenticación (privado por defecto), decorador `@Public()`, guard y decorador `@Roles(...)`, y adaptador que convierte el token en un `Actor { userId, role, orgId }`; marcar `@Public()` el endpoint de estado del servicio, y verificar con tests e2e "Endpoint protegido sin token", "Endpoint público sin token", "Acceso autorizado" y "Acceso no autorizado por rol"
- [ ] 1.2 Límite de intentos (`@nestjs/throttler`) en login, solicitud de recuperación y definición de contraseña, y verificar con test e2e "Ráfaga de intentos de login" (responde 429)

## 2. Dominio y puertos

- [ ] 2.1 Entidades de dominio `User` y `Organization` y value objects `Email` (normaliza) y `Password` (política de 10 caracteres a 72 bytes), sin imports de `@nestjs/*` ni `typeorm` y en archivos sin sufijo `.entity.ts`, y verificar con tests unitarios "Contraseña demasiado corta" y "Mismo correo con distinta escritura"
- [ ] 2.2 Puertos como clases abstractas en `application/ports`: `UserRepositoryPort`, `OrganizationRepositoryPort`, `RefreshTokenRepositoryPort`, `AccountActionTokenRepositoryPort`, `PasswordHasherPort`, `TokenServicePort` y `MailSenderPort`

## 3. Casos de uso de `identidad` (con tests de dominio)

- [ ] 3.1 "Registrar voluntario" (versión vigente del consentimiento, correo normalizado y único, política de contraseña, sin emitir tokens) y verificar con tests unitarios "Registro exitoso", "Correo ya registrado" y "Registro sin aceptar el consentimiento"
- [ ] 3.2 "Iniciar sesión" (cuenta y organización activas, tiempo constante si el correo no existe, emite access y refresh token) y verificar con tests unitarios los 4 escenarios de "Inicio de sesión" y "Token de un gestor"
- [ ] 3.3 "Renovar sesión" (rotación en la misma familia, vuelve a leer rol, organización y estado, margen de 30 segundos, reuso fuera del margen revoca todas las sesiones) y verificar con tests unitarios los 3 escenarios de "Renovación de sesión con rotación" y los 2 de "Reuso de un refresh token reemplazado"
- [ ] 3.4 "Cerrar sesión" y verificar con tests unitarios "Logout exitoso" y "Access token emitido antes del logout"
- [ ] 3.5 "Consultar sesión actual" y verificar con test unitario "Consulta con sesión válida"
- [ ] 3.6 "Definir primera contraseña" (enlace de 72 horas, un solo uso) y verificar con tests unitarios "Definir la primera contraseña" y "Enlace vencido o ya usado"
- [ ] 3.7 "Solicitar recuperación" y "Restablecer contraseña" (enlace de 30 minutos, respuesta uniforme, revoca todas las sesiones, sirve a cuentas sin contraseña) y verificar con tests unitarios los 4 escenarios de "Recuperación de contraseña"
- [ ] 3.8 "Listar cuentas" y "Activar/desactivar cuenta" (sin administradores, desactivar revoca sesiones) y verificar con tests unitarios los 4 escenarios de "Gestión de cuentas por el administrador"
- [ ] 3.9 "Crear primer administrador" (idempotente) y verificar con tests unitarios "Despliegue inicial" y "Semilla repetida"

## 4. Casos de uso de `organizaciones` (con tests de dominio)

- [ ] 4.1 "Dar de alta organización con su gestor" (atómico, envía el enlace de primera contraseña) y verificar con tests unitarios "Alta exitosa" y "Correo del gestor ya registrado"
- [ ] 4.2 "Listar organizaciones" y "Activar/desactivar organización" (desactivar revoca las sesiones de sus gestores en la misma transacción) y verificar con tests unitarios "Listar organizaciones", "Desactivar una organización con un gestor conectado" y "Reactivar una organización"

## 5. Persistencia (TypeORM)

- [ ] 5.1 Modelos ORM en archivos `*.orm.entity.ts` y repositorios adaptadores (`TypeOrmUserRepository`, etc.) con mappers dominio ↔ persistencia que implementan los puertos del punto 2.2; la entidad ORM no implementa el puerto
- [ ] 5.2 Migración `AddIdentidad` para `users` (con `consent_accepted_at` y `consent_version`), `organizations`, `refresh_tokens` (con `family_id` y `replaced_at`) y `account_action_tokens` (`npm run migration:generate -- src/migrations/AddIdentidad`), y verificar que `npm run migration:run` y `npm run migration:revert` aplican y revierten limpio contra Postgres local

## 6. Adaptadores de salida

- [ ] 6.1 `BcryptPasswordHasher` (costo 12, comparación contra un hash ficticio) y verificar con test unitario que hash y verificación son consistentes
- [ ] 6.2 `JwtTokenService` (HS256 fijo, 15 minutos, `sub`, `role` y `orgId`, secreto desde `ConfigService`) y verificar con test unitario la emisión, la verificación y el rechazo de un token expirado, con firma inválida o con otro algoritmo
- [ ] 6.3 Adaptador de correo para los enlaces de primera contraseña (72 horas) y de recuperación (30 minutos) y verificar con test unitario que arma el enlace correcto según el tipo

## 7. Adaptadores de entrada (HTTP)

- [ ] 7.1 `AuthController`: `POST /auth/registro`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/set-password`, `POST /auth/forgot-password`, `POST /auth/reset-password` (públicos) y `GET /auth/me`
- [ ] 7.2 `AdminController` (solo `administrador`): `GET /admin/usuarios`, `PATCH /admin/usuarios/:id/estado`, `POST /admin/organizaciones`, `GET /admin/organizaciones`, `PATCH /admin/organizaciones/:id/estado`, y verificar con tests e2e "Acceso de otro rol" de ambas capabilities

## 8. Semilla del primer administrador

- [ ] 8.1 Comando `npm run seed:admin` (lee `ADMIN_EMAIL` y `ADMIN_PASSWORD`), agregarlo al flujo de despliegue de `CI_CD.md` después de las migraciones, y verificar que ejecutarlo dos veces no crea un segundo administrador

## 9. Verificación de extremo a extremo

- [ ] 9.1 Test e2e: registro → login → `GET /auth/me` → refresh (rotación) → logout → el refresh token ya no sirve, y verificar que pasa en CI (`npm run test:e2e`)
- [ ] 9.2 Test e2e: reuso de un refresh token reemplazado dentro del margen no revoca la sesión, y fuera del margen revoca todas las sesiones, y verificar que pasa en CI
- [ ] 9.3 Test e2e: alta de organización con gestor → definir primera contraseña → login del gestor con `orgId` en el token, y verificar que pasa en CI
- [ ] 9.4 Test e2e: solicitar recuperación → restablecer contraseña → login con la nueva contraseña → el refresh token anterior ya no sirve, y verificar que pasa en CI
- [ ] 9.5 Test e2e: desactivar una organización → su gestor con sesión abierta no puede renovar ni iniciar sesión, y verificar que pasa en CI

## Workflow follow-up

- Proponer `add-auditoria` (registro de quién y cuándo de activaciones, desactivaciones y bajas, ADR-016), compartido con `postulaciones` y `moderacion`.
- Archivar el change (`/opsx:archive`) una vez revisado y mergeado, para que `identidad` y `organizaciones` queden en `openspec/specs/`.
- En `oportunext-frontend`, `autenticacion` consume `identidad` y `panel-admin` consume `identidad` y `organizaciones`.

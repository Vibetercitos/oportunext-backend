# Tasks

## 1. Dominio y puertos

- [ ] 1.1 Crear entidades de dominio `User` y `Organization` (sin decoradores de NestJS/TypeORM) y verificar que compilan sin importar nada de `@nestjs/*` ni `typeorm`
- [ ] 1.2 Definir los puertos `PasswordHasherPort`, `TokenServicePort` (firmar/verificar access token), `RefreshTokenRepositoryPort`, `AccountActionTokenRepositoryPort` y `MailSenderPort` como interfaces de dominio, y verificar que los casos de uso del punto 2 solo dependen de estas interfaces

## 2. Casos de uso (con tests de dominio)

- [ ] 2.1 Caso de uso "Registrar voluntario" (valida consentimiento, correo único, hashea contraseña) y verificar con tests unitarios los escenarios "registro exitoso", "correo ya registrado", "sin aceptar consentimiento" del spec `identidad`
- [ ] 2.2 Caso de uso "Crear cuenta de gestor/administrador" (sin contraseña, dispara token de set-password) y verificar con test unitario el escenario "Administrador crea un gestor"
- [ ] 2.3 Caso de uso "Login" (valida credenciales, cuenta activa, emite access + refresh token) y verificar con tests unitarios "login exitoso", "credenciales inválidas", "cuenta desactivada"
- [ ] 2.4 Caso de uso "Set password" (consume token de un solo uso, define contraseña) y verificar con tests unitarios "primera definición de contraseña", "enlace expirado o ya usado"
- [ ] 2.5 Caso de uso "Forgot password" + "Reset password" (emite token de recuperación, luego lo consume y revoca refresh tokens activos) y verificar con tests unitarios los 3 escenarios del spec
- [ ] 2.6 Caso de uso "Refresh token" (valida token no revocado/expirado, emite nuevo access token) y verificar con tests unitarios "refresh exitoso", "refresh token revocado o expirado"
- [ ] 2.7 Caso de uso "Logout" (revoca el refresh token usado) y caso de uso "Revocar sesiones de una cuenta" (usado por Set 2.3 cuenta desactivada e Identidad/F14) y verificar con tests unitarios ambos escenarios del spec

## 3. Persistencia (TypeORM)

- [ ] 3.1 Entidades TypeORM `UserOrmEntity`, `OrganizationOrmEntity`, `RefreshTokenOrmEntity`, `AccountActionTokenOrmEntity` (`type`: `set_password` | `password_reset`) implementando los puertos de persistencia del punto 1.2
- [ ] 3.2 Migración TypeORM para las 4 tablas nuevas (`npm run migration:generate -- src/migrations/AddIdentidad`) y verificar con `npm run migration:run` + `npm run migration:revert` que aplica y revierte limpio contra Postgres local

## 4. Adaptadores de salida

- [ ] 4.1 `BcryptPasswordHasher` (cost factor 12) implementando `PasswordHasherPort` y verificar con test unitario que hash/verify son consistentes y que un hash no es reversible a texto plano en el test
- [ ] 4.2 `JwtTokenService` implementando `TokenServicePort` (firma HS256, TTL 15 min, secreto desde `ConfigService`) y verificar con test unitario la emisión/verificación y el rechazo de un token expirado o con firma inválida
- [ ] 4.3 Adaptador de envío de correo para set-password y forgot-password (reutilizando el proveedor de correo ya previsto en la arquitectura del MVP 1) y verificar con test unitario que arma el enlace correcto por tipo de token

## 5. Adaptadores de entrada (HTTP)

- [ ] 5.1 `AuthController`: `POST /auth/registro`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/set-password`, `POST /auth/forgot-password`, `POST /auth/reset-password`, conectados a los casos de uso del punto 2
- [ ] 5.2 Guard de autenticación (verifica access token) + decorator `@Roles(...)` + guard de autorización por rol, reutilizable por los módulos futuros, y verificar con tests e2e los escenarios "acceso autorizado", "acceso no autorizado por rol", "petición sin token o con token inválido"
- [ ] 5.3 Rate limiting (NestJS Throttler) en `login`, `forgot-password` y `set-password`/`reset-password`, y verificar con test e2e que una ráfaga de intentos por encima del límite responde 429

## 6. Panel de administración (organizaciones y usuarios)

- [ ] 6.1 Caso de uso "Dar de alta organización piloto y gestor" y verificar con test unitario el escenario "Alta de organización y gestor"
- [ ] 6.2 Casos de uso "Listar organizaciones", "Activar/desactivar organización" y verificar con tests unitarios los 3 escenarios del requirement "Panel de administración — organizaciones"
- [ ] 6.3 Casos de uso "Listar usuarios", "Activar/desactivar usuario" y verificar con tests unitarios los 2 escenarios del requirement "Panel de administración — usuarios"
- [ ] 6.4 `AdminController`: `POST /admin/organizaciones`, `GET /admin/organizaciones`, `PATCH /admin/organizaciones/:id/estado`, `GET /admin/usuarios`, `PATCH /admin/usuarios/:id/estado`, protegidos con el guard de roles (solo `administrador`) y verificar con test e2e el escenario "Acceso denegado a otro rol"

## 7. Verificación de extremo a extremo

- [ ] 7.1 Test e2e del flujo completo: registro de voluntario → login → refresh → logout → el refresh token ya no sirve, y verificar que pasa en CI (`npm run test:e2e`)
- [ ] 7.2 Test e2e del flujo de cuenta creada por admin: crear gestor → set password con el enlace → login, y verificar que pasa en CI
- [ ] 7.3 Test e2e del flujo de recuperación: forgot-password → reset-password → login con la nueva contraseña → el refresh token emitido antes del reset ya no sirve, y verificar que pasa en CI
- [ ] 7.4 Test e2e del flujo de admin: dar de alta organización y gestor → desactivar la organización → el gestor no puede iniciar sesión, y verificar que pasa en CI

## Workflow follow-up

- Archivar el change (`/opsx:archive` o `openspec archive add-identidad-auth`) una vez revisado y mergeado, para que `identidad` quede en `openspec/specs/` como la spec principal.
- Proponer el change equivalente en `oportunext-frontend` (`autenticacion`) consumiendo estos endpoints.

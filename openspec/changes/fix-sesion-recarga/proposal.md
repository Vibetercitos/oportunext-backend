# Proposal

## Why

Desde el 3/12/2026, en producción y en development, **recargar la página cierra la sesión** de cualquier usuario.

Ese día la sesión del navegador pasó a una cookie HttpOnly (PR #22 del backend y PR #16 del frontend). El frontend llama a `POST /auth/refresh` al recargar y a `POST /auth/logout` al cerrar sesión **sin cuerpo y sin `Content-Type`**, porque el token viaja en la cookie. Pero ambos endpoints validan el cuerpo con `refreshTokenSchema.partial()`: `partial()` vuelve opcionales los campos, no el cuerpo. Con Express 5 un cuerpo ausente llega como `undefined`, la validación falla y la API responde `400 VALIDATION_ERROR`. El frontend trata ese 400 como sesión inválida y la cierra.

Efectos medidos contra las dos APIs el 7/12/2026:

| Petición | Respuesta |
|---|---|
| `POST /auth/refresh` sin cuerpo (lo que hace el navegador) | 400, debía ser 200 o 401 |
| `POST /auth/refresh` con `{}` | 401 (correcto sin cookie) |
| `POST /auth/logout` sin cuerpo | 400: el refresh token no se revoca ni se borra la cookie |

Las pruebas no lo detectaron porque los e2e del modo cookie siempre envían `{}` y las del frontend simulan la API.

La spec de identidad tampoco describía el modo cookie: este cambio lo documenta.

## What Changes

- `optionalRefreshTokenSchema` (`refreshTokenSchema.partial().default({})`): un cuerpo ausente cuenta como `{}` en `POST /auth/refresh` y `POST /auth/logout`. El resto del contrato no cambia: un `refreshToken` mal formado sigue siendo 400.
- Dos e2e reproducen al navegador: renovar y cerrar sesión con la cookie y sin cuerpo; y sin cookie ni cuerpo, 401 en la renovación y 204 en el cierre.
- Spec de identidad: requisito nuevo "Sesión del navegador con cookie HttpOnly".

## Capabilities

### New Capabilities

### Modified Capabilities

- `identidad`: se agrega el requisito del modo cookie (renovación y cierre sin cuerpo, origen confiable).

## Impact

- `src/modules/identity/infrastructure/in/http/identity.schemas.ts` y `auth.controller.ts`.
- `test/identity-api.e2e-spec.ts`.
- Sin cambios en el frontend ni en la base de datos. Basta desplegar el backend.

# Spec Delta

## ADDED Requirements

### Requirement: Sesión del navegador con cookie HttpOnly
El sistema SHALL entregar el refresh token del navegador solo en una cookie HttpOnly cuando la petición declara el modo cookie (`X-Session-Mode: cookie`), y SHALL renovar y cerrar esa sesión leyendo el token de la cookie, sin exigir cuerpo en la petición. Antes de usar la cookie SHALL exigir que el origen sea exactamente el del frontend.

#### Scenario: Recargar la página
- **WHEN** el navegador pide renovar la sesión en modo cookie, desde el origen del frontend, con una cookie vigente y sin cuerpo
- **THEN** el sistema responde 200 con un nuevo access token, rota la cookie y no devuelve el refresh token en el JSON

#### Scenario: Cerrar sesión desde el navegador
- **WHEN** el navegador pide cerrar la sesión en modo cookie, desde el origen del frontend y sin cuerpo
- **THEN** el sistema revoca el refresh token de la cookie si existe, borra la cookie y responde 204

#### Scenario: Sin cookie
- **WHEN** el navegador pide renovar la sesión en modo cookie sin cookie y sin cuerpo
- **THEN** el sistema responde 401 con el código `INVALID_REFRESH_TOKEN`, nunca un error de validación

#### Scenario: Origen ajeno
- **WHEN** una petición en modo cookie llega sin origen o desde un origen distinto al del frontend
- **THEN** el sistema responde 403 sin usar la cookie

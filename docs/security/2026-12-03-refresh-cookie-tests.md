# Pruebas de sesiones con cookie y protección CSRF

Rama: `security/refresh-cookie`, PR posterior al endurecimiento de cabeceras y rate limits. Todos los datos son sintéticos en Postgres y Redis locales. El modo antiguo de cuerpo JSON se mantiene durante la transición para que los clientes cacheados no pierdan sesión al desplegar backend antes que frontend.

| Caso | Evidencia | Resultado esperado |
| --- | --- | --- |
| Login nuevo | `test/identity-api.e2e-spec.ts` | `Set-Cookie` HttpOnly/SameSite y respuesta JSON sin refresh token |
| Rotación | `test/identity-api.e2e-spec.ts` | Nuevo valor de cookie, solo access token en JSON |
| Logout | `test/identity-api.e2e-spec.ts` | Cookie borrada y familia de tokens revocada |
| CSRF | `test/identity-api.e2e-spec.ts` | Falta de Origin y Origin ajeno devuelven 403; cookie no se consume |
| Migración | `test/identity-api.e2e-spec.ts` | Token antiguo en el cuerpo se rota una vez a cookie sin devolver token en JSON |
| Atributos de producción | `refresh-cookie.spec.ts` | Cookie `__Host-`, Secure, HttpOnly, SameSite=Lax, Path=/ |
| Atributos de Railway development | `refresh-cookie.spec.ts` | Cookie Secure, HttpOnly, SameSite=None: `up.railway.app` es sufijo público y ambos servicios son cross-site |
| Compatibilidad antigua | Suite e2e de identity | Login, refresh y logout con token en cuerpo siguen operativos durante la transición |
| CORS | `test/security.e2e-spec.ts` | Solo origen configurado, credenciales permitidas |

El navegador envía `X-Session-Mode: cookie` y credenciales en login, refresh y logout. Estas peticiones solo se aceptan si el encabezado Origin coincide exactamente con `FRONTEND_URL`; el encabezado personalizado provoca una comprobación CORS previa en navegadores. El access token sigue en memoria y se envía por Bearer en las otras rutas. El modo antiguo se retirará en un PR posterior cuando ya no queden clientes antiguos activos.

Ejecución local: `npm run build`, `npm run lint`, `npm run test` (40 archivos, 264 pruebas) y `npm run test:e2e` (21 archivos, 151 pruebas) pasaron con Postgres y Redis sintéticos.

```mermaid
sequenceDiagram
  participant B as Navegador
  participant A as API
  B->>A: POST /auth/login (Origin, X-Session-Mode)
  A-->>B: accessToken + Set-Cookie HttpOnly
  B->>A: POST /auth/refresh (cookie, Origin, X-Session-Mode)
  A-->>B: nuevo accessToken + cookie rotada
  B->>A: POST /auth/logout (cookie, Origin, X-Session-Mode)
  A-->>B: 204 + cookie eliminada
```

La evidencia es el contrato HTTP comprobado por tests; una captura de la cookie expondría un secreto y se omite deliberadamente. Los runs de CI del PR conservan los logs y resultados completos.

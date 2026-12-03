# Evidencia de pruebas: cabeceras y límites

Rama: `security/server-hardening`. Datos: Postgres y Redis locales aislados; no se utilizaron cuentas reales. Los comandos se ejecutan antes del PR y GitHub Actions repetirá build, lint, tests y escaneos.

| Caso | Prueba / comando | Criterio de aceptación | Evidencia |
| --- | --- | --- | --- |
| Cabeceras API | `test/security.e2e-spec.ts` | HSTS, CSP y `nosniff` presentes; `X-Powered-By` ausente | Assert de Supertest |
| Límite general | `test/security.e2e-spec.ts` | Una ruta pública sin política específica devuelve 429 tras el cupo | Assert de Supertest |
| Login por cuenta e IP | `test/security.e2e-spec.ts` | Se limita un mismo correo y también la IP si rota correos | Assert de Supertest |
| Registro | `test/security.e2e-spec.ts` | 429 y `Retry-After` después del cupo por IP | Assert de Supertest |
| Healthcheck | `test/security.e2e-spec.ts` | Permanece disponible con el cupo agotado | Assert de Supertest |
| Contadores distribuidos | `test/redis-throttler.e2e-spec.ts` | 5 incrementos concurrentes, 3 permitidos y 2 bloqueados; el bloqueo expira | Redis local y asserts |
| Compilación / lint | `npm run build && npm run lint` | Salida 0 | Ejecución local y CI |
| Regresión backend | `npm run test` y `npm run test:e2e` | Todas las suites pasan | 263 unitarias y 148 e2e pasaron |

Comando de integración (con Postgres y Redis locales de prueba):

```sh
DB_HOST=127.0.0.1 DB_PORT=5439 DB_USERNAME=oportunext DB_PASSWORD=oportunext DB_NAME=oportunext \
REDIS_URL=redis://127.0.0.1:6381/2 npm run test:e2e -- test/security.e2e-spec.ts test/redis-throttler.e2e-spec.ts
```

Redis usa la base `/2` para aislar esta ejecución de los contadores anteriores. En CI cada job recibe un servicio Redis nuevo. No se adjunta captura para estos casos: la evidencia verificable son respuestas HTTP y aserciones; una imagen de terminal no añade información. Los logs y el resultado completo quedan en el run de GitHub Actions del PR.

La suite e2e completa se ejecutó con la base Redis `/4` y terminó con 21 archivos y 148 pruebas aprobadas. El backend de ambos entornos ya tiene `REDIS_URL` como referencia privada a Redis, con `--skip-deploys`; se activará en el siguiente despliegue. `TRUST_PROXY` está activo en production. Si Redis falla, el limitador devuelve error en lugar de permitir peticiones sin contador.

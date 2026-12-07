# Tasks

## 1. Instrumentación

- [x] 1.1 `telemetry.ts` con `NodeSDK` y la instrumentación automática, activo solo con `OTEL_EXPORTER_OTLP_ENDPOINT`; verificar con el exportador de consola que la API arrancada con `--import` emite trazas HTTP y de PostgreSQL, y que sin endpoint no emite ninguna
- [x] 1.2 Reemplazar las query strings por `redacted` en las peticiones entrantes y salientes; pruebas unitarias de `redactQuery` y verificación con la consola de que `lat` y `lng` de "Cerca de mí" no aparecen en las trazas

## 2. Despliegue

- [x] 2.1 Documentar las variables en `CI_CD.md` y `.env.example`
- [x] 2.2 Con la cuenta de SigNoz Cloud del equipo: configurar las variables en `backend` y `notification-worker` en Railway, y verificar que los dos servicios aparecen en SigNoz con trazas de una recomendación

## Workflow follow-up

- Fusionar; completar la tarea 2.2 cuando exista la cuenta y archivar el change.

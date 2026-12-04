# Proposal

## Why

SigNoz es la tendencia de Platform del proyecto (ADR-020, ADR-021). Hoy, para diagnosticar fallas en Railway, solo están los logs; RNF-01 (p95 ≤ 2 s) no se puede demostrar, y RNF-09 se cumple solo en parte.

## What Changes

- `src/observability/telemetry.ts`: OpenTelemetry con la instrumentación automática de Node (HTTP, Express, PostgreSQL y Redis). Se carga antes de la API y del worker con `NODE_OPTIONS=--import ./dist/observability/telemetry.js` (el backend es ESM) y envía las trazas a SigNoz Cloud por OTLP.
- **Sin `OTEL_EXPORTER_OTLP_ENDPOINT` no hace nada:** desarrollo local, tests y CI no cambian.
- **Privacidad (ADR-003, ADR-015 y Ley 29733):** las query strings se reemplazan por `redacted` antes de salir, porque "Cerca de mí" envía la ubicación exacta del voluntario (`near=here&lat=&lng=`) y las llamadas a Nominatim llevan direcciones. SQL se traza como texto con marcadores, sin valores. Las cabeceras no se registran.
- Las trazas del sistema de archivos se desactivan, porque son ruido y consumen ingesta.
- Variables documentadas en `CI_CD.md` y `.env.example`. La clave de ingesta se configura en Railway cuando el equipo cree la cuenta de SigNoz Cloud.
- Sin cambios de comportamiento de la API (`skip_specs`).

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- Dependencias: `@opentelemetry/api`, `@opentelemetry/auto-instrumentations-node` y `@opentelemetry/sdk-node`.
- `src/observability/`, `CI_CD.md` y `.env.example`.
- Railway: variables `NODE_OPTIONS` y `OTEL_*` en `backend` y `notification-worker`.

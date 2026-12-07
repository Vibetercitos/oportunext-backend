# Tasks

## 1. Imagen

- [x] 1.1 `apk upgrade --no-cache` en la etapa `runtime` del `Dockerfile`, antes de `USER node`; verificar que `docker build` termina y que la API arranca en el contenedor
- [x] 1.2 Escanear la imagen con la misma versión de Trivy del security gate (`aquasec/trivy:0.57.1`, `--severity CRITICAL,HIGH --ignore-unfixed`) y verificar que no reporta vulnerabilidades

## Workflow follow-up

- Abrir el PR y verificar que el security gate pasa; fusionar y archivar el change.

# Proposal

## Why

El security gate (Trivy) falla desde el 3/12/2026 en cualquier commit: la imagen base `node:24-alpine` trae paquetes de Alpine con vulnerabilidades altas que ya tienen arreglo (OpenSSL en `libcrypto3` y `libssl3`, y BusyBox en `ssl_client` y `busybox-binsh`). No las introdujo ningún cambio del proyecto, pero bloquean los PR y la imagen desplegada las arrastra.

## What Changes

- La etapa final del `Dockerfile` actualiza los paquetes de Alpine (`apk upgrade --no-cache`) antes de quitar privilegios, así la imagen toma los arreglos aunque la etiqueta `node:24-alpine` todavía no se haya reconstruido.
- Sin cambios de comportamiento de la API ni de specs (`skip_specs`).

## Capabilities

### New Capabilities

### Modified Capabilities

## Impact

- `Dockerfile` (etapa `runtime`).
- CI: el job "Contenedor (Trivy)" del security gate vuelve a pasar.
- Despliegue: la siguiente imagen en Railway sale con los paquetes corregidos.

# Proposal

## Why

El voluntario necesita un perfil estructurado (habilidades, disponibilidad, ubicación, CV) antes de poder postular — la búsqueda por filtros y el matching del MVP 2 dependen de estos datos. Es la Iteración 1 del plan de entregas ("Perfiles y convocatorias").

## What Changes

- El voluntario completa su perfil: habilidades, intereses, experiencia, disponibilidad horaria, modalidad preferida y ubicación aproximada (departamento, provincia, distrito).
- Sube su CV en PDF (opcional).
- El sistema marca el perfil como completo cuando tiene los datos mínimos para postular.
- El voluntario puede editar su perfil luego de creado.

## Capabilities

### New Capabilities
- `perfiles`: datos del perfil del voluntario, su estado de completitud y la gestión del CV.

### Modified Capabilities
(ninguna)

## Impact

- **Backend**: nuevo módulo `perfiles`, con dependencia de `identidad` (el perfil pertenece a un usuario con rol `voluntario`).
- Bloquea la postulación (capability `postulaciones`, que requiere perfil completo) y la búsqueda por ubicación (capability `convocatorias/busqueda`, que usa el distrito del perfil como referencia cuando no hay permiso del navegador).
- Requiere almacenamiento de archivos (CV en PDF) — AWS S3 según la arquitectura del MVP 1.

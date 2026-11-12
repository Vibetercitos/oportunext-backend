# Proposal

## Why

El panel de administración necesita mostrar contexto útil en los detalles de organizaciones y usuarios. Los listados actuales solo incluyen identidad y estado, por lo que la interfaz no puede mostrar actividad real sin inventar cifras.

## What Changes

- Agregar resúmenes administrativos de solo lectura para organización y usuario.
- Incluir ubicación, recuentos de convocatorias, postulaciones y denuncias cuando correspondan.
- Restringir ambos endpoints al rol administrador y no exponer claves de archivos ni identidad de denunciantes.

## Capabilities

- `organizaciones`: detalle administrativo de organización.
- `identidad`: detalle administrativo de usuario.

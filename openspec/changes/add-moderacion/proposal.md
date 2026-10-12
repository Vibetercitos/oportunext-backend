# Proposal

## Why

El MVP 1 reemplaza la moderación previa por denuncias de la comunidad más revisión del administrador (F4), y el panel de administración (F14) extiende esto con la posibilidad de que el administrador dé de baja una convocatoria directamente. Es la Iteración 3 ("Denuncias y piloto").

## What Changes

- Un voluntario denuncia una convocatoria indicando un motivo (información falsa, cobro de dinero, contenido inapropiado, ya no vigente, u otro con comentario); una sola vez por convocatoria.
- El administrador ve las denuncias pendientes agrupadas por convocatoria y las motivos, y resuelve cada una: *desestimar* (sigue publicada) o *confirmar* (la convocatoria se da de baja).
- Si una convocatoria acumula 3 denuncias pendientes (propuesta), se oculta temporalmente hasta que el administrador la revise.
- El gestor no ve quién denunció su convocatoria.
- El administrador puede dar de baja una convocatoria directamente desde el panel de administración, sin que exista una denuncia (F14); queda registrado que fue iniciativa del administrador.

## Capabilities

### New Capabilities
- `moderacion`: denuncias de convocatorias (crear, revisar, resolver) y baja directa por el administrador.

### Modified Capabilities
(ninguna)

## Impact

- **Backend**: depende de `convocatorias/publicacion` (reutiliza el estado "dada de baja" y "oculta por denuncias" que esa capability define) y de `identidad` (rol `administrador`).

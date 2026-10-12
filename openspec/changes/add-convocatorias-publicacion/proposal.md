# Proposal

## Why

Sin convocatorias publicadas no hay nada que buscar ni postular — es la otra mitad de la Iteración 1 ("Perfiles y convocatorias"), junto con `perfiles`.

## What Changes

- El gestor de una organización piloto registra una convocatoria: título, descripción, requisitos, área, modalidad, horario, fechas, cupos, perfil buscado y ubicación.
- Si es presencial o híbrida, la dirección se geocodifica y el gestor confirma o ajusta el marcador antes de publicar.
- La convocatoria queda publicada y visible al instante (sin aprobación previa).
- La convocatoria pasa a *cerrada/vencida* al llegar su fecha de cierre.
- El administrador puede dar de baja una convocatoria directamente (F14) o como resultado de una denuncia confirmada (capability `moderacion`, que reutiliza este mismo estado).

**Asunción registrada:** el estado `borrador` del diagrama de estados del MVP 1 no tiene, en los flujos documentados (G1), un paso explícito de "guardar borrador" separado de publicar — el gestor completa el formulario y publica en una sola acción. Se modela `borrador` como un estado transitorio interno (creación en curso), no como una función de guardar-y-volver-después expuesta al gestor en este change.

## Capabilities

### New Capabilities
- `convocatorias/publicacion`: alta de convocatorias por el gestor, geocodificación/confirmación de ubicación, y su ciclo de vida (publicada, cerrada/vencida, dada de baja). Spec en `specs/convocatorias/publicacion/spec.md`.

### Modified Capabilities
(ninguna)

## Impact

- **Backend**: nuevo módulo `convocatorias` (sub-capability `publicacion`), depende de `identidad` (rol `gestor`, organización) y de un puerto de geocodificación (proveedor pendiente de elegir, ya marcado como decisión técnica abierta en `mvp1-alcance-y-flujos.md`).
- La capability `convocatorias/busqueda` depende de los datos que esta capability crea.
- La capability `moderacion` reutiliza el estado "dada de baja" que esta capability define.

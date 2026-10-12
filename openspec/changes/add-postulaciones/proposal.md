# Proposal

## Why

Cierra el ciclo que `convocatorias/busqueda` abre: encontrar una convocatoria no sirve si el voluntario no puede postular y la organización no puede revisar a sus postulantes. Es el núcleo de la Iteración 2 ("Ubicación y postulación").

## What Changes

- El voluntario postula a una convocatoria usando los datos de su perfil; no puede postular dos veces a la misma ni sin perfil completo.
- "Mis postulaciones": el voluntario ve el estado de cada una y puede retirar las que están *enviada* o *en revisión*.
- El gestor revisa a los postulantes de sus propias convocatorias (perfil y CV) y cambia el estado de cada postulación: *en revisión*, *aceptada* o *rechazada*.
- Cada cambio de estado dispara una notificación al voluntario (capability `notificaciones` se encarga de la entrega).

## Capabilities

### New Capabilities
- `postulaciones`: postular, retirar, revisar postulantes y el ciclo de estados de una postulación.

### Modified Capabilities
(ninguna)

## Impact

- **Backend**: depende de `perfiles` (perfil completo, datos a mostrar al gestor) y de `convocatorias/publicacion` (convocatoria vigente y organización dueña).
- Dispara eventos que consume `notificaciones` (capability separada, encargada del envío confiable del correo).

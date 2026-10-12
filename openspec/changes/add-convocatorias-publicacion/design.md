# Design

## Context

Depende de `identidad` (rol `gestor`, `organizationId`). Necesita un puerto de geocodificación externo — el proveedor concreto (Google Maps, Mapbox, OSM) sigue sin decidirse (`mvp1-alcance-y-flujos.md`, sección 6); este change no lo decide, solo define el puerto.

## Goals / Non-Goals

**Goals:**
- Que cambiar de proveedor de geocodificación no toque el dominio ni los casos de uso (puerto + adaptador).
- Dejar el estado de la convocatoria como una única fuente de verdad que `moderacion` también escribe (baja por denuncia o por administrador).

**Non-Goals:**
- Elegir el proveedor de mapas (decisión técnica abierta, se resuelve en un change propio o al implementar el adaptador).
- Búsqueda/filtros (capability `convocatorias/busqueda`, change separado).

## Decisions

### Puerto de geocodificación, proveedor por decidir
`GeocodingPort.geocode(direccion): { lat, lng }`. El adaptador concreto (`GoogleMapsGeocodingAdapter`, `MapboxGeocodingAdapter`, etc.) se implementa cuando se elija el proveedor.

**Por qué:** el spec solo exige "la dirección se geocodifica", no con qué proveedor — fijarlo ahora sería una decisión de negocio/costo que no corresponde a este design. El puerto deja la capability implementable ya mismo con un adaptador stub o fake en tests, y el adaptador real se agrega sin tocar el dominio.

### Estado como columna enum único, escrito por 2 capabilities
`status` vive en la tabla `convocatorias` (capability `convocatorias/publicacion`), pero `moderacion` también lo escribe (vía el puerto público de esta capability, no accediendo directo a la tabla).

**Por qué:** el spec de `moderacion` exige reutilizar el mismo estado `dada_de_baja` que esta capability define — tener dos tablas de estado sería duplicar la misma información y arriesgar que diverjan. `moderacion` llama a un caso de uso expuesto por esta capability (`DarDeBajaConvocatoria`), no escribe la tabla directamente — respeta el límite hexagonal entre módulos.

### `borrador` como estado transitorio, sin endpoint propio
No hay un endpoint "guardar borrador" — la convocatoria se crea y publica en una sola operación (ver la asunción registrada en `proposal.md`).

**Por qué:** ya documentado en la proposal; se repite acá porque afecta directamente el diseño de la tabla de tareas (no hay tarea de "guardar borrador" separada de "publicar").

## Riesgos / Trade-offs

- **[Riesgo]** El proveedor de geocodificación no resuelve una dirección peruana con precisión → **[Mitigación]** ya cubierto por el spec: el gestor siempre puede ajustar el marcador manualmente antes de publicar, la geocodificación es un punto de partida, no bloqueante.
- **[Riesgo]** `moderacion` y esta capability podrían terminar acoplados si el puerto público crece sin control → **[Mitigación]** el puerto expone solo lo que `moderacion` necesita (`darDeBaja(convocatoriaId, motivo, origen)`), no el repositorio completo.

## Migration Plan

1. Migración TypeORM: tabla `convocatorias`.
2. Sin datos previos que migrar (capability nueva).
3. Rollback: `npm run migration:revert`.

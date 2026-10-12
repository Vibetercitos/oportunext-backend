# Design

## Context

Lee la tabla `convocatorias` que crea `convocatorias/publicacion` (dependencia de datos, no de código — este change solo consulta). Para "cerca de mí" sin permiso del navegador, lee el distrito del `perfiles` del voluntario.

## Goals / Non-Goals

**Goals:**
- Que agregar un filtro nuevo no implique tocar la capa de persistencia de `convocatorias/publicacion`.
- Que el cálculo de distancia funcione igual sin importar si termina siendo PostGIS o `cube`/`earthdistance`.

**Non-Goals:**
- Elegir la extensión de PostgreSQL para distancias (decisión técnica abierta en `mvp1-alcance-y-flujos.md`, sección 6).
- Ranking por relevancia/matching (eso es Matching IA, MVP 2).

## Decisions

### Repositorio de lectura propio, no el mismo de `convocatorias/publicacion`
Este change define su propio `ConvocatoriaBusquedaRepositoryPort` (consultas de lectura con filtros, texto, distancia), separado del `ConvocatoriaRepositoryPort` de escritura de `convocatorias/publicacion`.

**Por qué:** son necesidades muy distintas (CQRS liviano, no formal) — escritura necesita invariantes de dominio, lectura necesita full-text + geo-queries optimizadas. Comparten la misma tabla física pero no el mismo puerto; evita que el puerto de escritura se infle con parámetros de filtrado que no le corresponden.

### Extensión de distancia detrás de un puerto, decisión pendiente
`DistanceQueryPort.cercaDe(lat, lng, radioKm): ConvocatoriaId[]`, implementado por un adaptador SQL concreto (PostGIS o `cube`/`earthdistance`) cuando se decida cuál soporta el Postgres de Railway.

**Por qué:** mismo criterio que la geocodificación en `convocatorias/publicacion` — es una decisión de infraestructura ya marcada como abierta en el documento fuente, no bloquea poder construir el resto de la capability con un adaptador de prueba.

### Visibilidad según el estado de la organización con un JOIN de solo lectura
La consulta de búsqueda une `convocatorias` con `organizations` solo para leer `is_active`, siguiendo la convención del proyecto: las lecturas para listados pueden usar un JOIN de solo lectura en un adaptador de consulta; las escrituras van por el puerto del otro módulo.

**Por qué:** es una condición de filtrado, no una regla de negocio de otro módulo; un puerto por cada filtro agregaría llamadas y complicaría la paginación.

## Riesgos / Trade-offs

- **[Riesgo]** Full-text search sin índice adecuado se vuelve lento a medida que crecen las convocatorias → **[Mitigación]** índice GIN sobre las columnas de texto relevantes (ya previsto como ADR-009 en la arquitectura).
- **[Riesgo]** "Cerca de mí" sin permiso usa el distrito del perfil, que es menos preciso que una coordenada → **[Mitigación]** ya aceptado y documentado en el spec; es el comportamiento esperado, no un bug.

## Migration Plan

Ninguna — este change no crea tablas, solo lee `convocatorias` (de `convocatorias/publicacion`) y el distrito de `perfiles`. El índice de búsqueda/distancia se agrega como parte de la migración de `convocatorias/publicacion` o en una migración de índices separada, según cuándo se implemente cada una.

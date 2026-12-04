# Design

## Context

- `GetRecommendations` calcula candidatas, puntaje y re-ranking en la petición y llama a `RecommendationLogPort.record` con una fila por recomendación servida (tabla `recommendations`: puntaje, componentes, versión y fecha).
- El frontend pide `GET /recommendations` cada vez que el voluntario abre "Descubrir" sin filtros, así que cada visita es una impresión ya registrada.
- `VolunteerOpportunityCatalog` busca el distrito del perfil con `findDistrictByNames` (departamento, provincia y distrito, sin distinguir mayúsculas ni tildes). Si no lo encuentra, `hasDistrict` es `false` y se recomienda sin filtrar por distancia ni puntuarla. Hoy el perfil guarda los tres nombres como texto libre, así que una errata desactiva el filtro sin aviso.
- Los pesos de `content-v1` (0.42 / 0.23 / 0.20 / 0.15) se eligieron con un caso de diseño, sin conjunto de evaluación.

## Goals / Non-Goals

**Goals:**
- Que el Matching avise cuando no puede usar la ubicación, en lugar de degradarse en silencio.
- Que un cambio de pesos se compare con números antes de publicarse.
- Registrar ahora lo que no se puede reconstruir después: el clic y la posición en que se mostró.

**Non-Goals:**
- Postulaciones atribuidas y métricas para el administrador: van con RF-11, junto con su pantalla. Se calculan con `recommendations.created_at` y `applications.created_at`, que ya existen.
- Ajustar los pesos: este change registra la línea base; otros pesos se publican en un change aparte, con su versión de modelo.
- Validar la ubicación al guardar el perfil: la corrige el change hermano del frontend (selección desde el catálogo); el aviso de este change cubre los perfiles ya guardados con texto libre.
- Embeddings (segunda etapa) y filtrado colaborativo.

## Decisions

### Columnas nuevas en `recommendations`, no una tabla de eventos
Se agregan `position smallint`, `latency_ms integer` y `clicked_at timestamptz`, todas nulas. Una fila ya representa una impresión; el clic es un único dato por impresión.
- *Alternativa:* tabla `recommendation_events`. Duplica las impresiones que ya existen y obliga a un JOIN para todo; con un solo evento nuevo no se justifica.
- *Descartado:* un identificador de petición. Ninguna métrica lo necesita; las filas de una visita ya comparten `created_at`.
- Las filas viejas quedan en `NULL`; la migración no inventa datos.

### Latencia medida en el caso de uso
`GetRecommendations` toma `performance.now()` al empezar y al terminar el ranking, antes de escribir el registro, y guarda el redondeo en milisegundos en todas las filas de la petición. Mide lo que pesa el Matching (lecturas, puntaje y ranking) sin contar la escritura del registro ni la red. `performance` es estándar de Node, así que no hace falta un puerto.

### Clic: solo el dueño, idempotente, 404 si no es suyo
`POST /recommendations/:id/click` ejecuta `UPDATE recommendations SET clicked_at = $now WHERE id = $id AND volunteer_id = $actor AND clicked_at IS NULL`. Si no actualiza nada, comprueba si existe la fila de ese voluntario: existe → ya tenía clic → 204; no existe → 404. Responder 404 a la recomendación de otro voluntario no revela que existe. El `id` se valida como UUID (400 si no lo es).

### Distrito no reconocido
`VolunteerProfilePort` expone `declaresDistrict` (el perfil tiene departamento, provincia y distrito). Si `declaresDistrict` y el catálogo responde `hasDistrict = false`, el caso de uso agrega la advertencia general `UNKNOWN_DISTRICT_WARNING`, que el frontend ya muestra con el enlace a "Mi perfil". Se calcula en el caso de uso y no en `ExplanationBuilder` porque es del perfil, no de una convocatoria.

### Conjunto de evaluación en `test/matching-eval/`
- `dataset.ts`: unos 8 perfiles sintéticos y un catálogo de unas 24 convocatorias con categoría, modalidad, franjas, habilidades, organización y distancia a cada perfil. Para cada perfil, los ids relevantes marcados a juicio humano (con una línea del porqué), no derivados de las reglas del puntaje, para no evaluar al modelo contra sí mismo.
- `matching-eval.spec.ts`: corre `isWithinReach`, `ContentScorer` y `MatchRanker` por perfil, calcula *precision@k* = relevantes en el top k / k, promedia, imprime una tabla por perfil y falla si la *precision@5* promedio baja de `MIN_PRECISION_AT_5`.
- `MIN_PRECISION_AT_5` se fija con la medición de `content-v1` redondeada hacia abajo a 0.05 y se documenta en el archivo. Subirlo es parte de cualquier change que mejore los pesos.
- Corre con la suite unitaria (`**/*.spec.ts`), así que entra en CI sin configuración nueva; `npm run eval:matching` lo corre solo. Queda fuera de `src/`, así que no entra en la imagen de producción.

## Risks / Trade-offs

- [Las etiquetas las pone una sola persona] → el archivo pide que el equipo las revise; la línea base se recalcula si cambian.
- [El conjunto es chico] → sirve para detectar regresiones y comparar versiones, no para afirmar la precisión en producción; se dice así en el archivo.
- [Los clics tienen sesgo de posición] → por eso se guarda la posición junto con el clic.

## Migration Plan

- Migración `AddRecommendationFeedback`: `ADD COLUMN` nulos, sin reescribir la tabla. Se aplica sola al arrancar en Railway (`DB_MIGRATIONS_RUN=true`).
- El `id` en la respuesta y la advertencia nueva son aditivos: el frontend desplegado ya muestra las advertencias generales.
- Rollback: `migration:revert` quita las columnas; el código anterior no las lee.

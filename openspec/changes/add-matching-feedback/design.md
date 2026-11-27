# Design

## Context

- `GetRecommendations` calcula candidatas, puntaje y re-ranking en la petición y llama a `RecommendationLogPort.record` con una fila por recomendación servida (tabla `recommendations`: puntaje, componentes, versión y fecha).
- El frontend pide `GET /recommendations` cada vez que el voluntario abre "Descubrir" sin filtros, así que cada visita es una "impresión" ya registrada.
- Las postulaciones viven en el módulo `application` (tabla `applications` con `volunteer_id`, `opportunity_id` y `created_at`). El módulo `recommendation` ya hace una lectura de solo lectura sobre esa tabla (ADR-005).
- Los pesos de `content-v1` (0.42 / 0.23 / 0.20 / 0.15) se eligieron con un caso de diseño, sin conjunto de evaluación.

## Goals / Non-Goals

**Goals:**
- Que cada recomendación servida deje la traza necesaria para medir su efecto (clic, postulación) y su latencia.
- Que un cambio de pesos se pueda comparar con números antes de publicarse.

**Non-Goals:**
- Pantalla de métricas en el panel del admin (va con RF-11; acá solo el endpoint).
- Ajustar los pesos: el change registra la línea base; si la evaluación sugiere otros pesos, se cambian en un change aparte con su propia versión de modelo.
- Embeddings (segunda etapa) y filtrado colaborativo.

## Decisions

### Columnas nuevas en `recommendations`, no una tabla de eventos
Se agregan `request_id uuid`, `position smallint`, `latency_ms integer` y `clicked_at timestamptz null`. Una fila ya representa una impresión; el clic es un único dato por impresión.
- *Alternativa:* tabla `recommendation_events` (impresión, clic, postulación). Más flexible, pero duplica las impresiones que ya existen y obliga a un JOIN para todo. Con un solo tipo de evento nuevo no se justifica.
- Las filas viejas quedan con las columnas nuevas en `NULL` (la migración no inventa datos); las métricas las cuentan como impresiones sin posición.

### Latencia medida en el caso de uso
`GetRecommendations` toma `performance.now()` al empezar y al terminar el ranking, antes de escribir el registro, y guarda el redondeo en milisegundos en todas las filas de la petición. Mide lo que pesa el Matching (lecturas, puntaje y ranking) sin contar la escritura del propio registro ni la red. `performance` es estándar de Node, no un framework, así que no hace falta un puerto.

### Clic: solo el dueño, idempotente, 404 si no es suyo
`POST /recommendations/:id/click` ejecuta `UPDATE recommendations SET clicked_at = $now WHERE id = $id AND volunteer_id = $actor AND clicked_at IS NULL`. Si no actualiza nada, se consulta si existe una fila con ese `id` y ese voluntario: existe → ya tenía clic → 204; no existe → 404. Responder 404 (y no 403) a la recomendación de otro voluntario no revela que existe. El `id` se valida como UUID (400 si no lo es).

### Postulaciones atribuidas: se calculan al consultar
Sin tocar el módulo `application`: un JOIN de solo lectura entre `recommendations` y `applications` por `(volunteer_id, opportunity_id)` con `applications.created_at` entre `recommendations.created_at` y 14 días después. Cada postulación se cuenta una vez y se atribuye a la recomendación más reciente anterior a ella (`DISTINCT ON (application.id) ... ORDER BY recommendation.created_at DESC`), cuya versión de modelo recibe el crédito.
- *Alternativa:* que el frontend mande el `recommendationId` al postular. Más preciso (sabe que vino del carrusel), pero cambia el contrato de postulación y no cuenta a quien vio la recomendación y postuló desde la búsqueda. La ventana de 14 días es la convención habitual de atribución por exposición.

### Definición de las métricas
Por `model_version`, en las filas con `created_at` dentro de los últimos `days`:
- `served`: filas (impresiones).
- `clicks`: filas con `clicked_at`.
- `clickRate`: `clicks / served`.
- `recommendedPairs`: pares distintos (voluntario, convocatoria).
- `attributedApplications`: postulaciones atribuidas según la decisión anterior.
- `applicationRate`: `attributedApplications / recommendedPairs` (sobre pares y no sobre impresiones, porque la misma convocatoria se muestra en cada visita).
Las tasas se redondean a 4 decimales; con `served = 0` no hay fila. `days` es un entero de 1 a 365, 30 por defecto.

### Conjunto de evaluación en `test/matching-eval/`
- `dataset.ts`: unos 8 perfiles sintéticos (habilidades, intereses, disponibilidad, si tienen distrito) y un catálogo de unas 24 convocatorias con categoría, modalidad, franjas, habilidades, organización y distancia a cada perfil. Para cada perfil, los ids relevantes marcados a juicio humano (con una línea del porqué), no derivados de las reglas del puntaje, para no evaluar al modelo contra sí mismo.
- `matching-eval.spec.ts`: corre el pipeline de dominio (`isWithinReach`, `ContentScorer`, `MatchRanker`) por perfil, calcula *precision@k* = relevantes en el top k / k, promedia, imprime una tabla por perfil y falla si la *precision@5* promedio baja de `MIN_PRECISION_AT_5`.
- `MIN_PRECISION_AT_5` se fija con la medición de `content-v1` redondeada hacia abajo a 0.05, y se documenta en el archivo. Subirlo es parte de cualquier change que mejore los pesos.
- Corre con la suite unitaria (`vitest`, `**/*.spec.ts`), así que entra en CI sin configuración nueva; `npm run eval:matching` lo corre solo y con detalle.
- Como queda fuera de `src/`, no entra en la imagen de producción.

## Risks / Trade-offs

- [Las etiquetas del conjunto las pone una sola persona] → se marca en el archivo que el equipo debe revisarlas; la línea base se recalcula si cambian.
- [Con ~20 convocatorias reales, las métricas en vivo tendrán poco volumen] → el endpoint sirve igual para validar el flujo; la evaluación fuera de línea es la que decide los pesos por ahora.
- [La atribución por ventana cuenta postulaciones que habrían ocurrido igual] → es una cota superior del efecto; se documenta así en la respuesta (nombre `attributedApplications`, no "causadas").
- [Más filas por visita] → cuatro columnas pequeñas; el índice existente `(volunteer_id, created_at)` sigue sirviendo, y se suma uno en `(created_at)` para las métricas por período.

## Migration Plan

- Migración `AddRecommendationFeedback`: `ADD COLUMN` nulos (sin reescribir la tabla) e índice en `created_at`. Se aplica sola al arrancar en Railway (`DB_MIGRATIONS_RUN=true`).
- El campo `id` nuevo en la respuesta es aditivo: el frontend desplegado lo ignora hasta que se publique su change hermano.
- Rollback: `migration:revert` quita las columnas; el código anterior no las lee.

# Diseño: búsqueda semántica de convocatorias

## Decisiones del equipo (9/12/2026)

- **Consulta:** opción A, el modelo en el proceso del API.
- **Dependencias:** se aprueban `@huggingface/transformers` y pgvector.
- **Job (decidido al construir):** como el API ya carga el modelo, el job corre **dentro del API**, fuera de la petición. Hace un *backfill* al arrancar y luego corre cada `EMBEDDINGS_REFRESH_MINUTES` (10 por defecto), sin solaparse. Así no hace falta un cron de Railway nuevo ni RAM adicional. Si se pasa a la opción B o se escala a varias réplicas, el mismo caso de uso puede moverse a un cron sin cambios: es idempotente.
- **Umbral:** se calibró en 0,82 con la evaluación (ver la sección 5).

## Punto de partida (verificado el 9/12/2026)

| Tema | Estado actual |
|---|---|
| Búsqueda | `TypeOrmOpportunitySearch.search`: `search_vector @@ websearch_to_tsquery('spanish', …)` como **filtro**. Ordena por origen y fecha de publicación, **no por relevancia** (sin `ts_rank`). |
| Puerto | `OpportunitySearchPort.search(criteria)` en `opportunity/application/ports/opportunity-search.port.ts`. |
| Postgres en Railway | Un nodo. La extensión `vector` (pgvector 0.8.7) **está disponible** para instalar; hoy hay instaladas `cube` y `earthdistance`. La duda del documento de investigación queda resuelta. |
| Postgres en local y CI | `postgres:16-alpine`, sin pgvector. |
| Procesos en Railway | `backend` (unos 100 MB de RAM en promedio y 320 MB de pico en 7 días), `notification-worker` (unos 80 MB), `ingestion-cron`, `frontend`, Postgres y Redis. |
| Imagen | `node:24-alpine`. ONNX Runtime no corre en Alpine (prueba técnica). |
| Antecedente de evaluación | `test/matching-eval` + `npm run eval:matching`, con un umbral mínimo en el spec. Se imita para MRR@10. |
| ADR-018 | "Ningún modelo se ejecuta durante la petición". Se escribió para el matching, pero la búsqueda semántica tiene que vectorizar la consulta del voluntario **en el momento**. Hace falta un ADR-025 que lo resuelva. |

## Las cuatro piezas

El diseño tiene cuatro piezas. Cada una tiene opciones; la recomendada va marcada con ⭐.

### 1. Dónde se vectoriza la consulta (la decisión de costo)

| Opción | Cómo | RAM y costo | A favor | En contra |
|---|---|---|---|---|
| **A ⭐ En el proceso del API** | `EmbeddingPort` con un adaptador de Transformers.js que carga el modelo de forma perezosa en `backend` | +~450 MB en `backend`, unos **USD 4,5 al mes** | Lo más simple: sin servicio nuevo ni red. 6–7 ms por consulta. El mismo adaptador sirve después al matching. | La imagen del API pasa a `slim`. Contradice al pie de la letra el ADR-018 (requiere el ADR-025). El arranque en frío de la primera búsqueda tarda ~1 s. |
| **B Servicio `embedder` aparte** | Un proceso Node pequeño en Railway (`slim`) con `POST /embed` en la red privada. El API lo llama con un timeout de 300 ms y, si falla, usa full-text. | +~500 MB (modelo y proceso base), unos **USD 5 al mes** | El API sigue en Alpine y liviano, y se cumple el ADR-018 tal cual. Un solo proceso con el modelo sirve a la búsqueda, el job y el matching. | Un servicio más que desplegar y vigilar. Suma un salto de red (~2–5 ms). Si Railway lo duerme, la primera búsqueda vuelve a full-text. |
| **C En el navegador** | Transformers.js web en la SPA; el API recibe el vector de la consulta. | USD 0 en el servidor | Sin RAM extra. | Cada usuario descarga ~120 MB la primera vez, lo que en celulares es inviable. El API tendría que confiar en vectores que envía el cliente. **No recomendada.** |
| **D Sin modelo: sinónimos en Postgres** | Diccionario de sinónimos (`dict_xsyn`) curado a mano | USD 0 | Barato y explicable. | No es deep learning ni generaliza. Sirve solo como **línea base** de la evaluación, no como la técnica. |

**Recomendación: A**, salvo que el equipo quiera mantener el API en Alpine y el ADR-018 sin cambios; en ese caso, B. Con cualquiera de las dos, el plan Hobby (USD 5 incluidos, hoy se usan unos USD 3) se supera en unos USD 2,5–3 al mes. El job de la pieza 3 **no** suma RAM permanente.

### 2. Dónde se guardan y se comparan los vectores

| Opción | A favor | En contra |
|---|---|---|
| **pgvector ⭐** (`vector(384)` en `opportunity_embeddings`, con el operador `<=>`) | El ranking semántico, los filtros, la fusión RRF y la paginación se resuelven en **una sola consulta SQL** sobre el mismo `visible()`. Admite un índice HNSW si el catálogo crece. Ya está disponible en Railway. | Hay que instalar la extensión y cambiar la imagen de Postgres en local y CI a `pgvector/pgvector:pg16`. |
| `real[]` (lo que fijó el ADR-018 para el matching) | No necesita extensión. | La similitud se calcula en JS: hay que traer todos los vectores visibles, filtrarlos y después paginar, lo que duplica la lógica de visibilidad y de filtros fuera de SQL. Con filtros y paginación es la peor opción. |

La tabla es aparte (`opportunity_embeddings`: `opportunity_id` PK/FK, `embedding vector(384)`, `content_hash`, `model_version`, `embedded_at`) y no va como columna en `opportunities`. Así, el job escribe solo en su tabla, y cambiar de modelo es otra `model_version`, sin tocar el catálogo.

**Texto que se vectoriza:** `passage: <título>. <categoría>. <habilidades>. <descripción recortada a ~400 tokens>`. La consulta se vectoriza como `query: <texto>`, que es el formato que pide E5.

### 3. Job que calcula los vectores

| Opción | A favor | En contra |
|---|---|---|
| **Cron de Railway `embedding-cron`** (como `ingestion-cron`), cada 10 min | El proceso termina al acabar, así que la RAM se paga solo mientras corre (unos segundos): costo ≈ 0. Vectoriza solo lo visible cuyo `content_hash` cambió (idempotente), y en el primer despliegue llena todo el catálogo (*backfill*). | Una convocatoria nueva o editada tarda hasta 10 min en ser "semántica". Mientras tanto aparece igual por el lado full-text de la fusión. |
| **En el propio API, cada 10 min ⭐** (elegida al construir) | Sin servicio nuevo ni RAM extra, porque el modelo ya está cargado. Hace el *backfill* al arrancar. | Con varias réplicas, cada una correría el job (es idempotente: solo repite trabajo). |
| Cola BullMQ en un worker | Vector en segundos tras publicar o editar. | El worker cargaría el modelo de forma permanente: +450 MB **además** del API. |
| En la petición de publicar o editar | Inmediato. | Contradice el ADR-008 (nada pesado en la petición) y no cubre la ingesta externa. |

El job es un adaptador de entrada (`infrastructure/in/jobs/embedding-refresh.scheduler.ts`): lee las convocatorias visibles por el puerto de opportunity y escribe solo en `opportunity_embeddings`. Usa un caso de uso `RefreshOpportunityEmbeddings` y los puertos `EmbeddingPort` y `OpportunityEmbeddingRepositoryPort`. Así respeta la arquitectura hexagonal y `lint:arch`.

### 4. Fusión con la búsqueda actual (RRF)

Solo cuando hay `q` y el orden no lo fija otro criterio:

```
fts   = visibles + filtros, con search_vector @@ query, ordenadas por ts_rank_cd    → rango r_fts
sem   = visibles + filtros, con embedding, ordenadas por embedding <=> :qvec, top 30 → rango r_sem
score = 1/(60 + r_fts) + 1/(60 + r_sem)      (k = 60, Cormack et al. 2009)
resultado = fts ∪ sem, ordenado por score DESC, id; paginado; total = |fts ∪ sem|
```

- **Corte semántico:** solo entran las 30 más cercanas **y** con similitud ≥ `SEMANTIC_MIN_SIMILARITY` (0,82). Sin corte, toda búsqueda devolvería todo el catálogo. Las puntuaciones de E5 quedan muy juntas (0,83–0,84 en la prueba técnica), así que el umbral se calibra con el conjunto de evaluación y no se adivina.
- **"Cerca de mí"** sigue ordenando por distancia, y el **calendario**, por fecha de cierre. En ambos casos la fusión solo decide **qué** convocatorias entran.
- **Sin vector de consulta** (el modelo no cargó, la cola de inferencias está llena o se pasó el tiempo límite de 1,5 s): solo full-text, ordenado por `ts_rank_cd`. Si falla el SQL semántico, pasa lo mismo. Los fallos de carga del modelo y del SQL se registran en el log; los timeouts no, porque el caso de uso es TypeScript puro.
- **Protección del API:** una inferencia a la vez con una cola de 4; más allá, se rechaza al momento y se busca por palabras. Hay una caché de los últimos 256 vectores de consulta (al paginar se repite la misma consulta). Si el modelo no carga, no se reintenta durante 5 minutos.
- **Costo acotado:** full-text aporta como máximo 500 candidatos (`FULL_TEXT_CANDIDATES`), así que el `total` de una búsqueda con texto queda acotado.
- **Modelo fijado:** revisión `761b726` de `Xenova/multilingual-e5-small`, que forma parte de `modelVersion`. La imagen no descarga modelos en runtime (`EMBEDDINGS_ALLOW_REMOTE=false`).
- El puerto no cambia de firma: `SearchCriteria` suma `queryEmbedding: number[] | null`, que llena el caso de uso con el `EmbeddingPort`. El adaptador SQL no conoce el modelo.

### 5. Evaluación (MRR@10)

- `test/search-eval/dataset.ts`: un catálogo fijo de unas 60 convocatorias sintéticas pero realistas (voluntariados y oportunidades académicas, ADR-023) y **unas 40 búsquedas** con sus ids relevantes, juzgados a mano. Las consultas se reparten así:
  - ~15 con vocabulario distinto ("ayudar a niños" → Mentoría escolar),
  - ~15 con palabras exactas, para que la fusión no empeore lo que ya funciona,
  - ~10 mixtas o ambiguas, incluidas algunas con faltas de ortografía.
- `npm run eval:search` levanta Postgres con pgvector, siembra el catálogo, corre el job y mide MRR@10 (además de Recall@10 y el % de búsquedas sin resultados) para:
  1. la búsqueda actual (full-text con orden por fecha),
  2. full-text ordenado por `ts_rank_cd`,
  3. solo semántica,
  4. la fusión RRF.
  Imprime la tabla comparativa, que es la evidencia de la métrica.
- `MIN_MRR_AT_10` se fija con el valor medido, redondeado hacia abajo a 0,05, como en `matching-eval`. Corre en CI con el modelo en caché (`actions/cache` de `~/.cache/huggingface`). No entra en `verify.sh`, que no debe depender de la red.
- Las etiquetas las escribe una persona y **el equipo debe revisarlas** (misma advertencia que en `matching-eval`).
- **Sesgo conocido:** el umbral se calibró con las mismas 40 búsquedas que validan el mínimo, así que el MRR reportado es optimista. Para una medición independiente, hay que sumar un conjunto de validación aparte.

**Resultado (10/12/2026, `multilingual-e5-small-q8`, 58 convocatorias y 40 búsquedas, un texto por llamada al modelo):**

| Variante | MRR@10 | Recall@10 | Sin resultados | MRR significado | MRR palabras | MRR mixtas |
|---|---|---|---|---|---|---|
| Actual (palabras, por fecha) | 0,475 | 0,404 | 53 % | 0,000 | 1,000 | 0,625 |
| Palabras con `ts_rank_cd` | 0,475 | 0,404 | 53 % | 0,000 | 1,000 | 0,625 |
| Solo significado | 0,940 | 0,945 | 0 % | 0,914 | 1,000 | 0,896 |
| **Fusión RRF (umbral 0,82)** | **0,940** | **0,920** | **0 %** | **0,914** | **1,000** | **0,896** |

| Umbral | MRR@10 | Recall@10 | Resultados promedio |
|---|---|---|---|
| 0,78 | 0,940 | 0,945 | 10,0 |
| 0,80 | 0,940 | 0,945 | 9,6 |
| **0,82** | **0,940** | **0,920** | **7,4** |
| 0,84 | 0,900 | 0,766 | 3,2 |
| 0,86 | 0,750 | 0,573 | 1,0 |

Cómo leerlo:
- La búsqueda actual no encuentra nada en las 18 búsquedas "por significado".
- La fusión no empeora ninguna búsqueda con palabras exactas (MRR 1,000).
- "Solo significado" empata con la fusión en este catálogo corto. La fusión se mantiene porque protege las coincidencias exactas (nombres propios como "Fulbright" o "Pachacamac") cuando el catálogo crezca y el modelo dude.
- `MIN_MRR_AT_10` queda en 0,90 (lo medido, redondeado hacia abajo a 0,05).
- **Un texto por llamada al modelo.** Dentro de un lote, el relleno (*padding*) cambia el vector del modelo cuantizado: el vector de una convocatoria dependía de con cuáles caía en el lote. Una primera medición daba 0,960 porque vectorizaba las 40 consultas juntas, algo que una búsqueda real nunca hace. Ahora el job y la evaluación vectorizan un texto por llamada, igual que la consulta en producción.

## Costo medido (Railway development, 10/12/2026)

Tarifas de Railway ([pricing/plans](https://docs.railway.com/pricing/plans)): **USD 10 por GB de RAM al mes** y **USD 20 por vCPU al mes**, cobradas por minuto según el uso real, no según el límite del servicio. Los builds y las imágenes no se cobran.

| Concepto | Medido | Costo al mes |
|---|---|---|
| RAM del backend en reposo | 0,5–0,78 GB, frente a ~0,12 GB sin el modelo: **+0,4–0,65 GB** | **USD 4–6,5** |
| Picos de RAM con carga | hasta 1,2 GB, solo mientras dura la carga | centavos |
| CPU por búsqueda nueva | ~6,7 ms de vCPU (150 por segundo saturan 1 vCPU) | ~USD 0,05 por millón de búsquedas |
| CPU del job | 14 s para 494 convocatorias; después, solo lo que cambia | centavos |
| `notification-worker` e `ingestion-cron` | usan la misma imagen, pero sin `EMBEDDINGS_PROVIDER` no cargan el modelo | USD 0 |

**Total: USD 4–7 al mes**, casi todo por la RAM fija del modelo. Con el plan Hobby (USD 5 de uso incluidos), el proyecto pasa a pagar uso extra. Antes de medir, la estimación era de USD 4,5.

## Riesgos y preguntas abiertas

1. **Costo recurrente** de USD 4–7 al mes (ver "Costo medido"), por encima del plan Hobby. → Lo decide el equipo.
2. **Dependencia pesada:** `@huggingface/transformers` (474 MB en `node_modules`). Para achicarla, se puede usar `onnxruntime-node` y el tokenizador directamente (pendiente en la prueba técnica). Se propone empezar con Transformers.js y medir la imagen.
3. **ADR-018 frente a la vectorización en la petición** → ADR-025 en `oportunext-arquitectura`, y una fila nueva en la tabla de ADR de `CLAUDE.md`.
4. **Medición en Railway amd64** (RAM y latencia reales): sigue pendiente. Se hace en el entorno `development`, nunca en producción, sin la intervención del equipo.
5. **Migración:** solo agrega (`CREATE EXTENSION vector`, tabla nueva). No es destructiva. En Railway corre al arrancar (`DB_MIGRATIONS_RUN=true`).
6. **Catálogo pequeño:** con pocas decenas de convocatorias, la mejora será modesta (utilidad "media"). La evaluación con un catálogo fijo muestra el efecto sin depender del volumen real.

## Criterios de aceptación

- **CA1:** buscar "ayudar a niños" devuelve "Mentoría escolar" en el top 3, aunque no compartan palabras (e2e con Postgres, pgvector y el modelo real, o un `EmbeddingPort` determinista en las pruebas e2e rápidas).
- **CA2:** una búsqueda con palabras exactas sigue devolviendo esas convocatorias en el top 3 (sin regresión).
- **CA3:** con el modelo caído, la búsqueda por texto responde igual, con full-text ordenado por relevancia y sin error 500.
- **CA4:** los filtros, la visibilidad, "cerca de mí" (orden por distancia) y el calendario se comportan como hoy cuando hay `q`.
- **CA5:** el job vectoriza solo las convocatorias visibles nuevas o con el texto cambiado, y una segunda corrida sin cambios no escribe nada.
- **CA6:** `npm run eval:search` imprime MRR@10 de las 4 variantes sobre unas 40 búsquedas, y la fusión supera a la búsqueda actual. El umbral queda fijado en el spec.
- **CA7:** `lint`, `lint:arch`, los tests unitarios y e2e y el build pasan, y la imagen `slim` arranca y sirve `/health`.

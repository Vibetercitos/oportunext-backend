# Diseño: clasificación automática por área académica

## Context

- **Datos reales (producción, 9/12/2026):** 480 convocatorias publicadas, todas externas. El modelo solo cuenta con dos textos útiles:
  - el **título**: ~257 en inglés, el resto en español;
  - la **institución**.
  - La descripción es una plantilla igual para toda la fuente y `requirements` viene vacío, así que no sirven.
- **Línea base medida:** reglas de palabras clave sobre las 480.
  - **97 (20 %)** no coinciden con ninguna área; ejemplos: *Mediación*, *Edificación Sostenible*, *Costas y Puertos*.
  - **135 (28 %)** coinciden con varias, muchas por error.
  - Varias son programas abiertos a cualquier disciplina, como *Research Grants in Germany* o *Doctorado 2026*.
- **Lo que traen las fuentes:**
  - Fundación Carolina agrupa sus programas por los ejes de la Agenda 2030 (Personas, Prosperidad, Planeta…), no por disciplina. Sirve como pista, no como etiqueta.
  - El DAAD tiene un filtro por grupo de materias (`subjectGrps`), pero no se pudo verificar si sus datos lo traen.
- **Patrón existente:** `RefreshOpportunityEmbeddings` + `EmbeddingRefreshScheduler` (ADR-025) ya resuelven "calcular algo por convocatoria fuera de la petición, idempotente, con versión de modelo". Este cambio usa el mismo patrón.
- **Colisión de nombres:** `SearchCriteria.area` es el área geográfica del INEI. El concepto nuevo se llama `field` en el código.
- **Guardado de la ingesta:** el upsert de `TypeOrmExternalOpportunityCatalog` lista las columnas que actualiza (`ON CONFLICT … DO UPDATE SET`). Las columnas nuevas no están en esa lista, así que la ingesta nunca las pisa.

## Goals / Non-Goals

**Goals:**
- Que el área salga de un modelo **entrenado y medido**, no de reglas, y que su calidad quede protegida en CI.
- Ninguna dependencia nueva en producción y ningún costo de infraestructura.
- Que la ingesta (ADR-023) no cambie.

**Non-Goals:**
- Clasificar voluntariados: siguen con su categoría (causa).
- Que el estudiante reporte un área equivocada desde la app. Se puede agregar después; por ahora corrige el admin.
- Leer la página oficial de cada convocatoria para tener más texto. Eso es extracción de información (técnica 5).
- Usar el área en Matching o en el perfil del estudiante (fase 2).

## Decisions

### D1. Taxonomía: 6 áreas OCDE + "Cualquier área"

Códigos: `natural_sciences`, `engineering`, `medical_sciences`, `agricultural_sciences`, `social_sciences`, `humanities`, `any_field`.

**Cómo se asignan:**
- Hasta dos áreas por convocatoria.
- `any_field` es exclusiva: no se combina con otras.
- En la búsqueda, `any_field` cumple cualquier filtro de área. Si no, se esconderían justo los programas más amplios.

**Alternativas descartadas:**
- **Las 6 causas:** no sirven para becas de ingeniería o derecho.
- **CINE-F 2013 (11 campos):** con solo títulos y ~480 ejemplos, más clases dejan muy pocos ejemplos por clase.
- **Clase "Multidisciplinaria":** se confunde con "Cualquier área" y con la combinación de dos áreas. Bajaría el acuerdo entre etiquetadores sin darle nada al estudiante.

### D2. Modelo: híbrido de embeddings y reglas con regresión logística uno contra el resto

**Entrada:**
- `passage: ` + título + `. ` + institución;
- el mismo modelo de embeddings que la búsqueda semántica: `Xenova/multilingual-e5-small`, cuantizado a 8 bits, con la revisión fijada en `transformers-embedder.ts`, *mean pooling* y normalización. Da un vector de 384 dimensiones.

No se reusan los vectores guardados en `opportunity_embeddings`: incluyen la descripción, y la guía decide solo por título e institución.

**Características:** el vector de 384 dimensiones más 7 indicadores (0 o 1, multiplicados por 0,3), uno por área que marcan las reglas de palabras clave.

**Clasificador:**
- una regresión logística por área;
- regularización L2 (`alpha` = 1/256) y `class_weight="balanced"`, porque Agrarias tiene 16 ejemplos.

**Por qué, con números** (validación cruzada estratificada iterativa 5 × 3, sobre las 382 del entrenamiento; F1 macro). Es la medición con la que se decidió, antes de cleanlab y con vectores calculados en lote. Las cifras finales están en `ml/field-classifier/reports/cv.md`: híbrido 0,850 y reglas 0,801.

| Modelo | F1 macro |
|---|---|
| Reglas | 0,782 |
| N-gramas binarios de caracteres y palabras (el diseño original) | 0,589 |
| Embeddings solos | 0,781 |
| **Embeddings + reglas** | **0,829** |

Con ~380 títulos cortos, los n-gramas no alcanzan a aprender lo que las reglas traen escrito: Salud llegaba a 0,56 y Agrarias a 0,26. Los embeddings traen el significado ya aprendido, así que *oceanografía* y *marine biology* quedan cerca. Shamir eligió el híbrido el 10/12/2026.

**Riesgos que se aceptan:**
- **Dependencia de la búsqueda semántica.** El clasificador queda atado al embedder de la técnica 3 (ADR-025). Si `EMBEDDINGS_PROVIDER=disabled` o el modelo no carga, el job clasifica solo con las reglas y lo anota en `field_model_version` (`rules-v1`).
- **Ventaja de las reglas.** Se escribieron viendo los títulos de las 480 convocatorias, incluidas las de prueba. Los resultados del híbrido sobre la prueba son algo optimistas, y la ficha del modelo lo declara.

**Alternativas descartadas:**
- **N-gramas** (el diseño original): no superan a las reglas; ver la tabla.
- **Embeddings solos:** empatan con las reglas, así que no cumplen el criterio de aceptación.
- **Zero-shot con un LLM o NLI:** no se entrena nada, que es justo lo que esta técnica tiene que demostrar. Además, cuesta por llamada o pesa cientos de MB.

### D3. Entrenar en Python y predecir en TypeScript con un JSON versionado

**Entrenamiento:** `ml/field-classifier/train.py` (scikit-learn, solo en desarrollo) entrena y exporta `src/modules/opportunity/infrastructure/out/field-classifier/model.json`. El archivo contiene:
- la versión, por ejemplo `fields-v1`;
- el modelo de embeddings y el texto de entrada;
- el peso de los indicadores de las reglas;
- los coeficientes (384 + 7) y el sesgo de cada área, con la calibración ya incorporada;
- los umbrales de decisión y de revisión.

Pesa unos pocos KB.

**Predicción:** `JsonFieldClassifier`, en TypeScript, implementa `FieldClassifierPort` así:
1. pide el vector al `EmbedderPort`;
2. calcula los indicadores con las reglas portadas a TypeScript (`ml/field-classifier/rules.mjs` es la referencia);
3. calcula un producto punto y una sigmoide por área;
4. aplica la regla de decisión (D4).

Hay dos pruebas unitarias:
- **Paridad del modelo.** Compara las probabilidades de TypeScript con las de Python para ~20 casos fijos que exporta el script, cada uno con su vector y sus reglas. Si difieren en más de 1e-6, falla.
- **Paridad de las reglas.** Compara las reglas de TypeScript con `data/rules.csv` en las 480 convocatorias.

Los vectores los calcula `ml/field-classifier/embed.mjs` con la misma biblioteca y la misma revisión que el API.

**Alternativas descartadas:**
- **ONNX:** suma una dependencia y su runtime para lo que son productos punto.
- **Entrenar en TypeScript:** se pierden scikit-learn, la validación cruzada y las métricas estándar, que el curso espera ver.

### D4. Regla de decisión y confianza

1. Se calcula `p` por área y se ordenan las áreas de mayor a menor `p`.
2. Si la mejor es `any_field` y alcanza `τ_decisión`, el resultado es `[any_field]`.
3. Si no, se toman hasta 2 áreas OCDE con `p ≥ τ_decisión`.
4. **Confianza** = la mejor `p`.
5. Si ninguna alcanza `τ_decisión`, el resultado es `[]` (sin clasificar); la confianza se guarda igual.
6. **Cola de revisión:** clasificadas por el modelo con `fields = []` o con confianza menor que `τ_revisión`.

`τ_decisión` y `τ_revisión` se calibran en validación cruzada y se guardan en el JSON. Así, una versión nueva del modelo trae sus propios umbrales.

### D5. Columnas en `opportunities`, no una tabla aparte

Una migración agrega a `opportunities`:

| Columna | Tipo |
|---|---|
| `fields` | `text[]`, NOT NULL, por defecto `'{}'` |
| `field_confidence` | `real`, acepta vacío |
| `field_model_version` | `text`, acepta vacío |
| `field_input_hash` | `text`, acepta vacío |
| `field_source` | enum `opportunity_field_source` (`model`, `manual`), acepta vacío |
| `field_classified_at` | `timestamptz`, acepta vacío |

Más un índice GIN sobre `fields`.

**Por qué:** el filtro y la presentación leen `fields` en la misma consulta que el resto de la convocatoria, sin JOIN. Los embeddings van en otra tabla porque pesan 384 floats; aquí son pocas columnas chicas.

**Alternativa descartada:** la tabla `opportunity_fields`. Obliga a un JOIN en cada búsqueda y no aporta nada.

### D6. Job `ClassifyOpportunityFields` dentro del API

**Caso de uso** `ClassifyOpportunityFields(repository, classifier, clock)`. El clasificador usa el `EmbedderPort` que ya existe y las reglas portadas a TypeScript. Sin embedder, clasifica solo con las reglas.
1. Lee las candidatas: externas, visibles, con `field_source` vacío o `model`.
2. Calcula el hash de la entrada (D2).
3. Clasifica solo las que cambiaron: otra versión del modelo u otro hash.
4. Guarda en lote.

El reporte devuelve `{ classified, unchanged, unclassified }`.

**Planificador** `FieldClassificationScheduler`, copia del de embeddings:
- corre al arrancar (eso llena las 480 ya publicadas) y cada `FIELD_CLASSIFICATION_INTERVAL_MINUTES` (60 por defecto);
- no superpone ejecuciones;
- una falla queda en el log y se reintenta en la siguiente vuelta.

**Por qué en el API y no en la ingesta:**
- deja intacta la ingesta (ADR-023), que es otro proceso (cron);
- reclasifica sola cuando cambia el modelo, sin esperar a la ingesta del día siguiente;
- una falla del clasificador no puede tumbar una fuente.

**Escritura protegida:** el `UPDATE` del job lleva `WHERE field_source IS DISTINCT FROM 'manual'`. Así, una corrección hecha entre la lectura y la escritura no se pierde.

### D7. API

**Búsqueda pública:**
- `GET /opportunities?field=a&field=b` usa `listOf(OPPORTUNITY_FIELDS)`.
- En SQL: `o.fields && :fields OR 'any_field' = ANY(o.fields)`.

**Resumen y detalle públicos:**
- `fields: OpportunityField[]`.
- Sin confianza, versión ni origen.

**Administración**, en `AdminOpportunitiesController` (`@Roles('admin')`):
- `GET /admin/opportunities/field-review?page&pageSize`: la cola de revisión, de la menor confianza a la mayor. Cada fila trae id, título, institución, fuente, áreas sugeridas, confianza y versión del modelo.
- `PUT /admin/opportunities/:id/fields`, con cuerpo `{ fields: OpportunityField[] }`:
  - valida con el mismo invariante del dominio (D1);
  - pone `field_source = 'manual'` y `field_confidence = NULL`;
  - solo acepta convocatorias externas (400 si es nativa) y responde 404 si no existe.

Las escrituras pasan por un caso de uso del módulo `opportunity`, dueño de la tabla. Se cumplen `lint:arch` y `architecture.spec.ts`.

### D8. Etiquetado híbrido: jurado de dos LLM, reglas y una persona

**Etiquetadores.** Todos reciben la misma guía (`ml/field-classifier/GUIA_ETIQUETADO.md`) y solo `id, título, institución`. Ninguno ve lo que puso otro.

| Etiquetador | Qué es | Por qué |
|---|---|---|
| Claude | Subagente con contexto aislado (`.claude/agents/field-annotator.md`), que solo lee su archivo de entrada y escribe su archivo de salida | Primera familia de LLM |
| Gemini | `ml/field-classifier/annotate_gemini.py`: versión fija, temperatura 0, salida JSON con esquema y lotes de 50 | Otra familia: los errores de los LLM se correlacionan más entre modelos del mismo fabricante (Kim et al., 2025) |
| Reglas | Las palabras clave de la línea base | Otro método, con otros errores |

**Parte humana.** Una persona (Shamir) usa una página de etiquetado con tres modos.

1. **Etiquetar** (piloto y conjunto de prueba), **a ciegas**: sin ver las sugerencias, para no anclarse en ellas (Berzak et al., 2016).
   - **Piloto: 50 al azar** del conjunto de entrenamiento. Para cada LLM se mide:
     - el acuerdo con la persona: alfa de Krippendorff con distancia MASI y kappa por área;
     - si los dos LLM fallan en las mismas convocatorias.

     Un LLM con α < 0,667 frente a la persona queda fuera del jurado.

     **Ronda 1 (10/12/2026).** Resultado: Claude α = 0,667 y Gemini α = 0,658. Los dos fallaron juntos en 16 convocatorias, cuando por azar se esperaban 6,8.

     El problema no estaba en los modelos: la guía y el criterio de la persona no coincidían. Shamir decidió:
     - aclarar la guía (v1.1) sin reglas nuevas;
     - corregir sus etiquetas del piloto, conservando las originales;
     - medir a los LLM sobre el conjunto de prueba, en vez de repetir el piloto.

     Por eso el umbral de α se aplica sobre la prueba (`agreement.py --set test`). Las etiquetas de los LLM sobre la prueba solo sirven para medirlos y nunca entran al entrenamiento. Detalle en `ml/field-classifier/reports/piloto-ronda1.md`.
   - **Conjunto de prueba: ~96.** Se eligen con estratificación iterativa sobre las etiquetas del jurado. Esas etiquetas sirven solo para elegir la muestra: la persona no las ve y no forman parte de la etiqueta de referencia.
2. **Resolver.** En el conjunto de entrenamiento, si Claude y Gemini coinciden, la etiqueta se acepta. Si no coinciden, la persona decide; ve las tres propuestas y la justificación de cada LLM.
3. **Revisar.** La persona revisa el 10 % de lo aceptado, elegido al azar. Si corrige más del 10 % de esa muestra, se revisa todo lo aceptado.

**Después del etiquetado:**
- `cleanlab` (Northcutt et al., 2021) marca las etiquetas sospechosas con probabilidades fuera de partición. La persona revisa cada una; nunca se corrigen solas.
- La ficha del conjunto de datos (`DATASHEET.md`, Gebru et al.) declara el proceso: prueba etiquetada por una persona, contrastada con un jurado de dos LLM.

**Limitación.** Con una sola persona no se puede reportar el acuerdo entre personas. Si un segundo integrante etiqueta el piloto, se agrega como dato.

### D9. Reproducibilidad del etiquetado y del modelo

- **Versiones de los LLM.** Se anotan con su identificador exacto: Gemini con una versión Flash estable, nunca un alias `-latest`, y el modelo de Claude del subagente.
- **Archivos versionados:**
  - las instrucciones, en `ml/field-classifier/prompts/`;
  - las respuestas originales, en `ml/field-classifier/raw/`;
  - las etiquetas de la persona, con fecha y modo, en `labels.csv`.
- **Seguridad.** La clave de Gemini se lee de `~/.config/oportunext/gemini.env`; no se imprime ni entra al repo ni al CI.
- **Separación de datos.** El conjunto de prueba se congela con su hash SHA-256. El CI falla si cambia.
- **Entrenamiento:**
  - se elige el modelo con validación cruzada estratificada iterativa (5 particiones × 3 repeticiones) sobre el entrenamiento;
  - se calibra con sigmoide;
  - los umbrales se fijan con predicciones fuera de partición.
- **Evaluación final.** Se evalúa una sola vez sobre la prueba e informa:
  - F1 macro con intervalo de confianza por *bootstrap*;
  - prueba de *bootstrap* pareada contra las reglas;
  - análisis de 20 errores.
- **Revisión del modelo.**
  - Un subagente auditor verifica una lista de hechos comprobables: hash, fuga de datos, reproducibilidad de métricas y criterios.
  - Revisa en contexto aislado y no juzga la calidad subjetiva, porque los LLM tienden a favorecer lo que generan (Panickssery et al., 2024).
  - La persona aprueba en el PR, con la ficha del modelo (`MODEL_CARD.md`, Mitchell et al., 2019).

**Criterios de aceptación.** Shamir los aprobó el 10/12/2026, antes de evaluar la prueba, con un cambio respecto de esta propuesta: la precisión exigida bajó de 0,85 a 0,80. La justificación:
- el 0,85 se había fijado sin datos;
- contra el etiquetado de Shamir, el jurado de LLM tiene precisión 0,88–0,91;
- los errores del modelo son casi siempre una segunda área de más, que no esconde la convocatoria;
- lo dudoso pasa igual a la cola de revisión.

El análisis está en `ml/field-classifier/reports/criterios.md`. Los criterios:
- F1 macro mayor que el de las reglas, con p < 0,05;
- ningún área con F1 < 0,50 sin justificación;
- brecha de F1 entre títulos en español y en inglés ≤ 0,15;
- cobertura ≥ 75 % con precisión ≥ 0,80 (el umbral `τ_revisión` se sigue eligiendo para 0,85, como margen);
- paridad entre Python y TypeScript;
- `model.json` < 1 MB.

## Risks / Trade-offs

| Riesgo | Mitigación |
|---|---|
| **Títulos cortos y bilingües.** Poca señal por ejemplo. | n-gramas de caracteres; umbral de decisión con vuelta a "sin clasificar"; cola de revisión. |
| **Pocos ejemplos en algunas áreas.** Agrarias tiene ~21. | `class_weight="balanced"`; F1 por área en el reporte; el F1 macro castiga ignorar las clases chicas. |
| **El conjunto de prueba (~96) es chico.** El F1 varía. | Se reporta también la validación cruzada (media ± desviación). El umbral del CI se redondea hacia abajo. |
| **Una sola persona en la parte humana.** | El jurado de dos LLM sirve de contraste; las limitaciones se declaran en la ficha del conjunto de datos. Si alguien más puede, etiqueta el piloto. |
| **Errores correlacionados entre LLM.** | Dos familias distintas más las reglas; en el piloto se mide si fallan en los mismos casos; la prueba es humana. |
| **La persona se ancla en las sugerencias de los agentes.** | El piloto y la prueba se etiquetan a ciegas; las sugerencias solo aparecen en el modo «Resolver». |
| **El revisor favorece al modelo de su familia.** | El auditor solo verifica hechos comprobables; aprueba una persona. |
| **Fuentes nuevas con otro estilo de títulos.** | El hash y la versión del modelo permiten reentrenar con las correcciones del admin (`field_source = 'manual'`) y reclasificar con solo desplegar. |
| **El TypeScript y el Python dan resultados distintos.** | Prueba de paridad (D3). |
| **El área queda para siempre si el admin se equivoca.** | El PUT es idempotente; el admin puede volver a corregirla. Devolverla al modelo queda fuera de este cambio. |

## Migration Plan

1. **Fusionar a `develop`.** Railway `development` corre la migración al arrancar (`DB_MIGRATIONS_RUN`). El job clasifica las convocatorias del entorno al arrancar.
2. **Verificar en `development`:**
   - `GET /opportunities?field=medical_sciences` devuelve resultados;
   - la cola de revisión responde;
   - el log muestra `Classified N opportunities`.
3. **Release `develop → main`.** Mismo comportamiento en producción: las 480 se clasifican en el primer arranque, sin pasos manuales.
4. **Rollback:** revertir el código basta, porque las columnas se ignoran. Si hace falta, la migración tiene `down` (quita las columnas, el enum y el índice). La ingesta no depende de nada de esto.

## Open Questions

- ¿Los datos del DAAD traen el grupo de materias? Si sí, sirve como pista adicional para el etiquetado. No cambia el diseño.
- Intervalo del job: 60 minutos por defecto. Se ajusta por variable de entorno sin tocar el código.

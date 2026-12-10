# Clasificador por área académica

Datos, etiquetado y entrenamiento del modelo que asigna el área académica a las convocatorias externas: cambio `add-clasificacion-areas`, decisiones D2–D4, D8 y D9 de su `design.md`.

En la API solo se usa `model.json`. Esta carpeta es solo para desarrollo: no entra al build ni al lint.

## Archivos

| Archivo | Qué es |
|---|---|
| `GUIA_ETIQUETADO.md` | La guía que siguen la persona y los LLM |
| `DATASHEET.md`, `MODEL_CARD.md` | Fichas del conjunto de datos y del modelo |
| `export.mjs` | Descarga las convocatorias desde la API pública (`data/items.csv`, `data/rules.csv`). Con `--check` valida `labels.csv` |
| `rules.mjs` | Reglas de palabras clave: línea base y rasgo del modelo |
| `prompts/`, `annotate_gemini.py`, `.claude/agents/field-annotator.md` | Etiquetadores del jurado. Sus respuestas originales van a `raw/` |
| `split.py` | Separa la prueba y el piloto (`data/splits.json`), una sola vez |
| `label_server.py`, `labeler.html` | Página de etiquetado local, con los modos Etiquetar, Resolver, Revisar y Sospechosas |
| `agreement.py` | Acuerdo de los LLM con la persona y decisión del jurado |
| `embed.mjs` | Vectores e5 (`data/vectors.json`, no versionado) |
| `features.py`, `train.py` | Características, regla de decisión, validación cruzada y exportación |
| `suspects.py` | Etiquetas sospechosas con cleanlab |
| `evaluate.py` | Evaluación única sobre la prueba |
| `reports/` | Informes generados |

## Preparación

```sh
nvm use 24 && npm ci                                   # en la raíz del repo: transformers.js para embed.mjs
cd ml/field-classifier
python3 -m venv .venv && .venv/bin/pip install -r requirements.txt
```

La clave de Gemini solo hace falta para volver a etiquetar. Va en `~/.config/oportunext/gemini.env` (`GEMINI_API_KEY=…`), nunca en el repo.

## Reentrenar con las mismas etiquetas

```sh
node embed.mjs                       # una vez por cada versión del modelo de embeddings
.venv/bin/python train.py            # reports/cv.md, model.json, parity-fixtures.json, test-set.json
```

`train.py` no lee el desempeño sobre la prueba.

## Sumar o reetiquetar convocatorias

1. `node export.mjs` trae las convocatorias publicadas. Cambian `items.csv` y `rules.csv`.
2. Las convocatorias nuevas se etiquetan con el jurado:
   - `python3 annotate_gemini.py --chunk 25`. Respeta el cupo gratuito: 20 peticiones por día;
   - el subagente `field-annotator`, por lotes `raw/claude/input-NNN.json`.
3. **El conjunto de prueba no se toca.** Las convocatorias nuevas van al entrenamiento; agregarlas a `splits.json` es un paso manual. Si hiciera falta una prueba nueva, es otra versión con su propio hash, y se documenta.
4. `python3 label_server.py` abre http://127.0.0.1:8765. Ahí la persona resuelve los desacuerdos y revisa la muestra. «Exportar» escribe `data/labels.csv`.
5. `node export.mjs --check`, y después `.venv/bin/python suspects.py`. La persona revisa las sospechosas en la página y se vuelve a exportar.
6. `train.py`.

## Publicar una versión nueva

1. Sube la versión en `train.py` (`VERSION = "fields-v2"`) y reentrena.
2. `.venv/bin/python evaluate.py --again "motivo"`. La prueba ya se evaluó una vez, así que cada nueva ejecución queda anotada con su motivo.
3. Actualiza `MODEL_CARD.md` con los resultados y pide la aprobación según los criterios de `design.md` (D9).
4. Corre `npm test`: la prueba de paridad de `JsonFieldClassifier` usa los `parity-fixtures.json` nuevos.
5. Con el despliegue, el job `ClassifyOpportunityFields` ve otro `field_model_version` y reclasifica solo. No toca las correcciones manuales.

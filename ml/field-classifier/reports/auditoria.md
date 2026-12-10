# Auditoría del clasificador por área (`fields-v1`)

- **Fecha:** 2026-12-10, 14:00 (-0500).
- **Alcance:** solo hechos comprobables, según la lista de verificación de `design.md` (D9). No se juzga calidad, estilo ni diseño.
- **Entorno:** Python 3.14.6 (`ml/field-classifier/.venv`, con `-W ignore`), scikit-learn 1.10.0, numpy 2.5.5 y Node v24.21.0.
- **Re-ejecuciones:** en una copia sin `.venv` en `/private/tmp/claude-501/s/262391244566/scratchpad/auditoria/run1/ml/field-classifier`. Las salidas de `train.py`, que van a `REPO/src/...` y `REPO/test/...`, cayeron dentro de `run1/`.
- **El repo no se modificó:** se tomó el sha256 de los 74 archivos de `ml/field-classifier`, `src/.../field-classifier`, `test/field-eval` y `openspec/changes/add-clasificacion-areas` (sin `.venv` ni `__pycache__`) antes y después. Sin diferencias. El único archivo escrito es este informe.
- **No se usó** la red, la clave de Gemini, `annotate_gemini.py`, `export.mjs` sin `--check` ni `label_server.py`.

## Resumen

| N° | Verificación | Resultado | Evidencia breve |
|---|---|---|---|
| 1 | Hash de la prueba | CUMPLE | `test-set.json`, `splits.json` y el recálculo coinciden: `275cbeb57cea781e21fae5acc49eef256d070c723685a5859e02861fa08d967b`, con 98 ids únicos. |
| 2 | Sin fuga | CUMPLE | (a) 0 ids de prueba en filas `train`. (b) `sha256Ids` = `0dddba70…a131d2b` = recálculo. (c) `rows` 382 = 382 filas `train`. (d) Las filas de prueba solo se usan en las líneas 256–262 (y 296–297, para el informe). |
| 3 | Referencia humana | CUMPLE | 98 filas `test` con `mode=etiquetar`. Cada una tiene exactamente 1 entrada `etiquetar` en `human.jsonl`. Sin diferencias de áreas con `test-set.json`: 0 en `labels.csv` y 0 en `human.jsonl`. |
| 4 | Validez de etiquetas | CUMPLE | `labels.csv válido: 480 filas`, con salida 0. |
| 5 | Reproducibilidad del entrenamiento | CUMPLE | `cv.md` idéntico salvo la línea 3 (la fecha). En `model.json`, la máxima diferencia absoluta en 2744 pesos y sesgos es 0. Solo difiere `trainedAt`. |
| 6 | Reproducibilidad de la evaluación | CUMPLE | `test.md` regenerado: solo difieren la línea 3 (fecha) y la 5 (`trainedAt`). F1, IC, p, F1 por área, cobertura y precisión son idénticos. |
| 7 | Paridad interna | CUMPLE | 20 casos. Máxima diferencia de probabilidad 0 (≤ 1e-9). 20 de 20 decisiones iguales. |
| 8 | Coherencia de criterios | CUMPLE | Los umbrales de `evaluate.py` (líneas 100–112) coinciden con D9. La tabla de criterios de `MODEL_CARD.md` coincide con `test.md`. |
| 9 | Tamaño | CUMPLE | `model.json`: 32 536 bytes, 32 KB, menos de 1 MB. |
| 10 | Secretos | CUMPLE | 0 coincidencias de `AIza…` y `AQ.…`, también en binarios. `.gitignore` excluye `.venv/` y `data/vectors.json`, confirmado con `git check-ignore`. |
| 11 | Cifras de los documentos | CUMPLE | Todas las cifras de las categorías pedidas coinciden. Hay 1 discrepancia de versión de guía, D1, y 2 observaciones. Ver abajo. |

## Detalle por verificación

### 1. Hash de la prueba

Script en `scratchpad/auditoria/c123.py`. Salida:
```
test-set.json sha256Ids : 275cbeb57cea781e21fae5acc49eef256d070c723685a5859e02861fa08d967b
splits.json sha256.test : 275cbeb57cea781e21fae5acc49eef256d070c723685a5859e02861fa08d967b
recalculado (test-set)  : 275cbeb57cea781e21fae5acc49eef256d070c723685a5859e02861fa08d967b n = 98 únicos = 98
ids test-set == splits.test: True
```
El recálculo es `sha256("\n".join(sorted(ids)).encode("utf-8"))`.

### 2. Sin fuga

```
filas labels.csv: 480 train: 382 test: 98 otros splits: {'test', 'train'}
ids duplicados en labels.csv: 0
(a) ids de prueba en filas train: 0 | splits.test ∩ train: 0
(b) model training.sha256Ids: 0dddba7088441cff983c42db3d16720b92b732d0a8a289836582415a7a131d2b
    sha256 ids train labels  : 0dddba7088441cff983c42db3d16720b92b732d0a8a289836582415a7a131d2b igual: True
(c) training.rows: 382 filas train: 382 igual: True
```

**(d) Lectura del código de `train.py`:**
- **Líneas 213–218.** Se leen todas las filas de `labels.csv` y los ids `splits["test"]`. Los ids solo sirven como guarda: aborta si algún id de prueba está en `train`.
- **Línea 216.** `train` contiene solo las filas con `split == "train"`.
- **Líneas 226–240.** La matriz `y`, los vectores, las reglas, la validación cruzada, la calibración, los umbrales y la exportación se construyen únicamente desde `train`.
- **Línea 246.** Los *fixtures* de paridad salen de `train_ids`.
- **Líneas 256–262.** Es el único lugar donde se leen filas de prueba (`test_rows = [r for r in labels if r["split"] == "test"]`), y solo para escribir `test-set.json`.
- **Líneas 296–297.** Usan los mismos `test_rows`, únicamente para escribir en `cv.md` su número y su sha256.

**En `split.py`:**
- Las etiquetas del jurado de las 480 convocatorias se usan solo para estratificar (líneas 46–55).
- La línea 76 asegura que prueba y entrenamiento no se cruzan y que el piloto está dentro del entrenamiento (`assert not set(test) & set(train) and set(pilot) <= set(train)`).
- No usa `labels.csv`.

### 3. Referencia humana

```
modes en test: {'etiquetar'}
filas test sin entrada etiquetar en human.jsonl: 0
ids test con >1 entrada etiquetar: 0
labels.csv(test) vs test-set fields distintos (conjunto): 0 (orden): 0
human.jsonl(última etiquetar) vs test-set (conjunto): 0 (orden): 0
ids test-set == ids labels test: True
```

### 4. Validez de etiquetas

```
$ PATH=~/.nvm/versions/node/v24.21.0/bin:$PATH node ml/field-classifier/export.mjs --check
labels.csv válido: 480 filas
exit=0
```

### 5. Reproducibilidad del entrenamiento

`train.py` corrió en la copia: salida 0, 5,6 s.

```
$ diff REPO/.../reports/cv.md run1/.../reports/cv.md
3c3
< Generado el 10/12/2026 13:55 por `train.py`.
> Generado el 10/12/2026 13:58 por `train.py`.
```

Comparación de `model.json` (script `cmpmodel.py`):
```
parámetros comparados: 2744 máx |dif|: 0 <=1e-6: True
resto de claves iguales (sin weights/bias/training): True
trainedAt: 2026-12-10T13:55:01-0500 vs 2026-12-10T13:58:03-0500 | resto training igual: True
thresholds repo: {'decision': 0.275, 'review': 0.425} copia: {'decision': 0.275, 'review': 0.425} alpha: 0.00390625 0.00390625
```

Además, con `cmp`, `test-set.json` y `parity-fixtures.json` regenerados son idénticos byte a byte a los del repo.

### 6. Reproducibilidad de la evaluación

En la copia se borró `reports/test.md` y se corrió `evaluate.py`, con salida 0. Usó estas rutas:
- `MODEL_PATH`: `run1/src/.../model.json`;
- `TEST_SET_PATH`: `run1/test/field-eval/test-set.json`.

```
$ diff REPO/.../reports/test.md run1/.../reports/test.md
3c3  < Generado el 10/12/2026 13:55 …  > Generado el 10/12/2026 13:58 …
5c5  < entrenado el 2026-12-10T13:55:01-0500.  > entrenado el 2026-12-10T13:58:03-0500.
```

Todo lo demás es idéntico:
- F1 del modelo 0.744 y de las reglas 0.695;
- IC 0.643–0.806 y diferencia +0.048 (+0.003 a +0.097);
- p = 0.013;
- F1 por área, por idioma y por fuente;
- cobertura 96 % con precisión 0.809;
- la tabla de criterios y los 41 errores.

### 7. Paridad interna

`features.HybridModel.load(REPO/.../model.json)` sobre `REPO/.../parity-fixtures.json` (script `parity.py`):
```
casos: 20 máx |dif| prob: 0 <=1e-9: True | decisiones iguales: 20 | tolerance en fixtures: 1e-06
```

### 8. Coherencia de criterios

**`evaluate.py` (líneas 100–112) frente a `design.md` D9 (líneas 247–252):**

| D9 | `evaluate.py` |
|---|---|
| F1 > reglas, p < 0,05 | `f1_model > f1_rules and p_value < 0.05` |
| Ningún área con F1 < 0,50 | `all(v >= 0.5 …)` |
| Brecha es/en ≤ 0,15 | `abs(es - en) <= 0.15` |
| Cobertura ≥ 75 % con precisión ≥ 0,80 | `coverage >= 0.75 and precision_above >= 0.80` |
| Paridad Python/TS | `None` («pendiente», lo verifica la prueba unitaria) |
| `model.json` < 1 MB | `size_kb < 1024` |

Además, `train.py` tiene `PRECISION_TARGET = 0.85`, como D9 («τ_revisión se sigue eligiendo para 0,85»), y la tolerancia de paridad de D3 (línea 101) es 1e-6.

**Tabla de `MODEL_CARD.md` frente a `test.md`:**
- F1: 0,744 vs 0,695, p = 0,013 = 0.744 vs 0.695, p = 0.013.
- Mínima por área: 0,65 = `natural_sciences` 0.65, la menor.
- Brecha: 0,059 = 0.720 − 0.661.
- Cobertura: 96 %, precisión 0,809 = 96 %, 0.809.
- Paridad: pendiente = pendiente.
- Tamaño: 32 KB = 32 KB.

### 9. Tamaño

`stat -f %z model.json` da `32536` bytes.

### 10. Secretos

```
$ grep -rIEo --exclude-dir={node_modules,.venv,.git} 'AIza[0-9A-Za-z_-]{30,}|AQ\.[0-9A-Za-z_-]{30,}' .   → 0 coincidencias
$ grep -rlaE … (incluye binarios)                                                                → 0 archivos
$ git check-ignore -v ml/field-classifier/.venv ml/field-classifier/data/vectors.json
ml/field-classifier/.gitignore:1:.venv/	ml/field-classifier/.venv
ml/field-classifier/.gitignore:3:data/vectors.json	ml/field-classifier/data/vectors.json
```

### 11. Cifras de los documentos

Script `c11.py`.

**Comprobadas y coincidentes:**

*Fuentes (`items.csv`, 480):*
- erasmus_mundus 199, fundacion_carolina 194, daad 84 y pronabec 3.

*Áreas (`labels.csv`, 480):*
- engineering 159, social_sciences 157, natural_sciences 85, any_field 66, humanities 53, medical_sciences 51 y agricultural_sciences 22.
- 367 filas tienen 1 área y 113 tienen 2.
- En la prueba: agrarias 6 y salud 9.

*Particiones:*
- prueba 98, entrenamiento 382, piloto 50;
- semilla 20261210 y sha256 `275cbeb5…967b`.

*Origen de la etiqueta en el entrenamiento (`labels.csv`, columna `mode`):*
- jurado 238, etiquetar (piloto) 39, resolver 26, revisar 27 y sospechosas 52;
- tocadas por Shamir: 144 (37,7 %, que redondea a 38 %);
- del jurado: 238 / 382 = 62,3 % (la ficha dice «62 %»).

*Proceso de etiquetado:*
- Desacuerdos Claude/Gemini fuera del piloto: 36.
- Aceptadas: 296; el 10 % es 29,6, y se revisaron 30.
- En «Revisar», las cambiadas respecto del consenso son 0 de 30.
- Sospechosas: 52, de las que se corrigieron 18.
- Piloto: 12 etiquetas cambiaron entre `human-piloto-ronda1.jsonl` y `human.jsonl`.
- Piloto, ronda 1: α 0,667 / 0,658, y fallan los dos en 16 (se esperaban 6,8), según `piloto-ronda1.md`.
- Prueba: α 0,761 / 0,755 (`acuerdo-prueba.md`; `jury.json` da 0.7614 / 0.755).
- La persona difiere del consenso del jurado en 21 de 86 consensos (24,4 %).
- Claude solo contra la persona en la prueba: F1 macro 0,8697 (la ficha dice 0,87).
- Segundas áreas en la prueba: persona 28, Claude 17 y Gemini 23.
- Gemini, lotes 0–6: 50 etiquetas cada uno, sin `itemsPerRequest`. Lotes 7–9: `itemsPerRequest: 25`.

*`MODEL_CARD.md`:*
- Validación cruzada: 0,801, 0,607, 0,808 y 0,852 = `cv.md`.
- `τ` 0,275 / 0,425, `alpha` 1/256, 32 KB, revisión `761b726` y peso de las reglas 0,3 = `cv.md` y `model.json`.
- Prueba: 0,744 (0,643–0,806), 0,695, +0,048 (+0,003 a +0,097), p 0,013, área principal 88 %, F1 por área, es 0,661 (36) y en 0,720 (62), cobertura 96 % con 0,809 = `test.md`.
- Errores, recalculados con `HybridModel`: 41 en total; falta la segunda 17, principal mal 12, sobra la segunda 8, segunda distinta 3, sin clasificar 1. En la segunda área hay 28 de 41, el 68,3 %.

## Discrepancias

**D1. Versión de la guía en la prueba**
- **Dónde:** `DATASHEET.md`, *Proceso de etiquetado*, punto 3: «**Prueba** (98, a ciegas, guía v1.1)». Lo mismo dicen `reports/piloto-ronda1.md` («las 98 etiquetadas a ciegas con la guía v1.1») y el encabezado de `reports/acuerdo-prueba.md`.
- **Qué dicen los datos:** en `data/human.jsonl`, 7 de las 98 entradas `etiquetar` de la prueba tienen `"guideVersion": "1.0"`. Se etiquetaron entre 2026-12-10T09:45:46 y 09:52:45. Las otras 91 tienen `"1.1"`.
- Esas 7 entradas no se reetiquetaron después: son idénticas a las de `data/human-piloto-ronda1.jsonl`, que tiene 58 entradas (50 del piloto y 8 de la prueba, 7 con v1.0 y 1 con v1.1).

```
('etiquetar', prueba, '1.0') 7
('etiquetar', prueba, '1.1') 91
```

**O1 (observación, no numérica). Versión de la guía de los LLM**
- `DATASHEET.md` dice «Todos los etiquetadores recibieron la misma guía» y, en su encabezado, «guía de etiquetado v1.1».
- Los 20 lotes de `raw/` (Claude 000–009 y Gemini 000–009) registran `"guideVersion": "1.0"`. Entre ellos están los usados para el α sobre la prueba (0,761 / 0,755) y para el consenso del jurado en el entrenamiento.

**O2 (observación, no numérica). Cuenta de Gemini en los lotes**
- `DATASHEET.md` dice, de los lotes 7–9 de Gemini: «cuenta UNMSM, en peticiones de 25 … Está anotado en cada lote».
- Los metadatos de `raw/gemini/batch-007..009.json` anotan `itemsPerRequest: 25`, pero no tienen ningún campo de cuenta. Las claves son `createdAt`, `guideVersion`, `itemsPerRequest`, `labels`, `model`, `modelVersion`, `temperature` y `usage`.
- No se puede comprobar en los datos la parte de «cuenta personal / cuenta UNMSM».

**Nota (fuera de la lista):** `split.py` declara `TEST_SIZE = 96`, pero `splits.json` tiene 98 ids de prueba. Los documentos usan 98 de forma consistente.

## Respuesta a las discrepancias (10/12/2026)

Ninguna afecta a los datos, las métricas ni el modelo: se corrigió la documentación.

- **D1.** `DATASHEET.md` y `reports/piloto-ronda1.md` dicen ahora que 91 etiquetas de prueba son con la guía v1.1 y 7 con la v1.0. Esas 7 se marcaron antes de la aclaración; se comprobó que ninguna cae en los casos que la v1.1 aclara y no se tocaron.
- **O1.** `DATASHEET.md` aclara que los LLM etiquetaron con la v1.0 y por qué no se volvieron a correr: la v1.1 solo agrega aclaraciones y ejemplos.
- **O2.** `DATASHEET.md` ya no dice que la cuenta esté anotada en cada lote. Lo que se anota es `itemsPerRequest` y `modelVersion`; la cuenta queda registrada solo en la ficha.
- **Tamaño de la prueba.** `split.py` y `DATASHEET.md` explican que se pidieron 96 y la estratificación dio 98.

# Ficha del modelo: clasificador por área académica `fields-v1`

Formato de *Model Cards for Model Reporting* (Mitchell et al., 2019). Entrenado el 10/12/2026. Cambio OpenSpec: `add-clasificacion-areas`.

## Qué hace

Asigna a cada convocatoria externa de oXtunity su área académica:
- una o dos de las 6 áreas OCDE adaptadas, o «Cualquier área» sola;
- `[]` cuando no está seguro.

Con eso, el estudiante puede filtrar las becas por su área. Lo que queda con poca confianza pasa a la cola de revisión del administrador.

## Cómo funciona

- **Entrada:** `passage: <título>. <institución>`. Solo el texto, como indica la guía.
- **Características:**
  - el vector de 384 dimensiones de `Xenova/multilingual-e5-small` (8 bits, revisión `761b726`), el mismo modelo que la búsqueda semántica (ADR-025);
  - 7 indicadores de las reglas de palabras clave (`rules.mjs`), multiplicados por 0,3.
- **Clasificador:**
  - una regresión logística por área: L2, `alpha` = 1/256, `class_weight="balanced"`;
  - calibración sigmoide (Platt) ajustada sobre predicciones fuera de partición e incorporada a los pesos.
- **Regla de decisión:**
  - `any_field` sola si es la más probable y llega a `τ_decisión` = 0,375;
  - si no, hasta 2 áreas con p ≥ 0,375;
  - la confianza es la p más alta;
  - por debajo de `τ_revisión` = 0,375, la convocatoria va a la cola de revisión. Coincide con `τ_decisión`: a la cola van solo las que el modelo deja sin clasificar.
- **Archivo:** `model.json`, de 32 KB. La API lo usa con el embedder que ya tiene cargado. Sin embeddings (`EMBEDDINGS_PROVIDER=disabled`), el job clasifica solo con las reglas (`rules-v1`).

## Datos

- **Entrenamiento:** 382 convocatorias. **Prueba:** 98, etiquetadas a ciegas por una persona.
- El detalle del etiquetado está en `DATASHEET.md`: jurado de Claude y Gemini más una persona, piloto en dos rondas y cleanlab.

## Selección del modelo

Validación cruzada estratificada iterativa, 5 × 3, solo sobre el entrenamiento (`reports/cv.md`):

| Modelo | F1 macro |
|---|---|
| Reglas de palabras clave | 0,801 |
| N-gramas binarios (el diseño original) | 0,607 |
| Embeddings solos | 0,796 |
| **Híbrido (elegido)** | **0,850** |

## Evaluación única sobre la prueba

`reports/test.md`. Se ejecutó dos veces, por el motivo que explica *Corrección de los vectores*.

| | F1 macro | IC 95 % (*bootstrap*) |
|---|---|---|
| **Modelo** | **0,747** | 0,649–0,809 |
| Reglas | 0,695 | — |

- **Diferencia con las reglas:** +0,052, con IC 95 % de +0,004 a +0,107 (*bootstrap* pareado, p = 0,017).
- **Área principal:** correcta en el 87 % de las convocatorias clasificadas.
- **F1 por área:** Naturales 0,61 · Ingeniería 0,85 · Salud 0,70 · Agrarias 0,67 · Sociales 0,80 · Humanidades 0,73 · Cualquier área 0,89.
- **Por idioma:** español 0,641 (36 casos) e inglés 0,733 (62).
- **Cobertura:** el 99 % queda clasificado sin revisión, con precisión 0,821.

## Criterios de aceptación

Aprobados antes de evaluar. El análisis está en `reports/criterios.md`.

| Criterio | Resultado | Cumple |
|---|---|---|
| F1 macro > reglas, p < 0,05 | 0,747 vs 0,695, p = 0,017 | sí |
| Ningún área con F1 < 0,50 sin justificación | la mínima es 0,61 | sí |
| Brecha español/inglés ≤ 0,15 | 0,092 | sí |
| Cobertura ≥ 75 % con precisión ≥ 0,80 | 99 %, precisión 0,821 | sí |
| Paridad Python–TypeScript ≤ 1e-6 | `json-field-classifier.spec.ts`: 20 casos dentro de 1e-6 | sí |
| `model.json` < 1 MB | 32 KB | sí |

## Análisis de errores

39 de las 98 convocatorias de prueba no coinciden exactamente con la persona:

| Tipo de error | Casos |
|---|---|
| Le falta la segunda área que puso la persona | 19 |
| El área principal está mal | 13 |
| Le sobra una segunda área | 4 |
| Acierta la principal, pero la segunda es otra | 2 |
| Sin clasificar | 1 |

El 64 % de los errores (25) está en la segunda área. Entre los de área principal, se repiten dos confusiones:
- Naturales con Ingeniería, en ciencias aplicadas: *Materials Science*, *Nanoscience*;
- Humanidades con Sociales: lexicografía, idiomas.

**Por qué la prueba da menos que la validación cruzada** (0,747 contra 0,850):
- **Etiquetas de entrenamiento:** el 62 % vienen del consenso del jurado de LLM. El jurado pone menos segundas áreas que la persona, así que el modelo aprendió ese criterio.
- **La prueba es solo de la persona.** La validación cruzada mide contra etiquetas como las del entrenamiento; la prueba, contra el criterio humano.
- **Un techo de referencia:** Claude solo, contra la persona en la prueba, llega a F1 0,87.
- **Un desliz en la prueba:** *Dirección y gestión de Servicios de Salud* está etiquetada Naturales y el modelo la puso en Salud y Sociales. No se corrigió después de ver los resultados.

## Corrección de los vectores

La primera evaluación (10/12/2026) usó vectores calculados en lotes de 32. La API, en cambio, los calcula de a uno, porque en un lote el relleno cambia el vector del modelo cuantizado; está documentado en `refresh-opportunity-embeddings`. La diferencia era chica: coseno mínimo 0,995 entre ambas versiones.

Se recalcularon los vectores de a uno y se reentrenó con la misma configuración, sin mirar la prueba. Después se volvió a evaluar, con el motivo anotado en `reports/test.md`.

- **Antes:** F1 0,744, p = 0,013. El informe está en `reports/test-vectores-en-lote.md`.
- **Ahora:** F1 0,747, p = 0,017.

Las cifras de esta ficha son las del modelo actual, el mismo que corre en la API.

## Limitaciones y riesgos

- **Ventaja de las reglas.** Se escribieron viendo los títulos de las 480, incluidas las de prueba. El F1 de las reglas es optimista, y el del híbrido en parte también, porque las usa como rasgo. Aun así, el modelo supera a las reglas sobre la misma prueba.
- **Muestras chicas.** Agrarias tiene 6 casos en la prueba y Salud 9; PRONABEC, 1. Sus métricas por grupo son poco confiables.
- **Dependencia de la búsqueda semántica.** Si cambia el modelo de embeddings, hay que reentrenar: `model.json` anota su modelo y su revisión.
- **Fuentes nuevas.** Se evaluó sobre Erasmus Mundus, Fundación Carolina, DAAD y PRONABEC. Una fuente nueva necesita volver a medir.
- **Una sola persona en la referencia.** El criterio de la segunda área es el suyo, documentado en la guía v1.1.

## Uso

- **Previsto:** filtrar y mostrar el área de las convocatorias externas en oXtunity, con revisión del administrador para lo de poca confianza. Las correcciones manuales (`field_source = manual`) no se sobrescriben.
- **No previsto:** decidir la elegibilidad de un postulante.

## Auditoría

El 10/12/2026, un agente en contexto aislado verificó 11 hechos comprobables y los 11 se cumplen (`reports/auditoria.md`):
- hash de la prueba;
- que no haya fuga entre entrenamiento y prueba;
- que la referencia de la prueba sea humana;
- que el entrenamiento y la evaluación se reproduzcan con diferencia 0;
- paridad interna;
- coherencia de los criterios;
- tamaño;
- secretos;
- cifras de los documentos.

Las discrepancias que encontró eran de documentación y se corrigieron.

## Aprobación

Aprobado por Shamir el 10/12/2026, según los criterios de `design.md` (D9), con los resultados de `reports/test.md` y la auditoría de `reports/auditoria.md`. La paridad Python–TypeScript se verificó después, en `json-field-classifier.spec.ts`.

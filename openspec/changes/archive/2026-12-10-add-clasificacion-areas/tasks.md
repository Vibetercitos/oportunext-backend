# Tareas

## 0. Arquitectura y glosario

- [x] 0.1 ADR-026 en `oportunext-arquitectura` (modelo entrenado fuera de línea, versionado como JSON y predicción en un job del API; relación con ADR-018, ADR-023 y ADR-025), y su fila en la tabla de ADR de `CLAUDE.md`. Se verifica con el PR del ADR enlazado en esta tarea: commit `13d913a` en `oportunext-arquitectura` (main).
- [x] 0.2 Fila "área académica: ciencias naturales, … , cualquier área" → `field` (`natural_sciences`, `engineering`, `medical_sciences`, `agricultural_sciences`, `social_sciences`, `humanities`, `any_field`) en el glosario de `CLAUDE.md`. Se verifica leyendo el glosario.

## 1. Dominio

- [x] 1.1 `OPPORTUNITY_FIELDS` y `OpportunityField` en `opportunity/domain/opportunity-field.ts`, con `assertValidFields`: como máximo 2, sin repetidos y `any_field` exclusiva. Se verifica con pruebas unitarias de cada caso válido e inválido.
- [x] 1.2 `fieldPassage(title, institution)` (`passage: ` + título + institución; lo que lee el clasificador, D2) y `fieldInputHash` (SHA-256 del pasaje, en el caso de uso), más `decideFields` (regla D4) y `ruleFields` (reglas portadas de `rules.mjs`). Se verifica con pruebas unitarias del pasaje y de la regla D4, y con la paridad de las reglas contra `data/rules.csv` en las 480.

## 2. Persistencia

- [x] 2.1 Migración `AddOpportunityFields`: columnas `fields text[] NOT NULL DEFAULT '{}'`, `field_confidence`, `field_model_version`, `field_input_hash`, `field_source` (enum `opportunity_field_source`) y `field_classified_at`, más el índice GIN sobre `fields`, con su `down`. Se verifica con `npm run migration:run` y `migration:revert` sobre la base local.
- [x] 2.2 Columnas en `OpportunityOrmEntity` y en el mapper. Se verifica con `opportunity-persistence.e2e-spec.ts`: una convocatoria guardada y leída conserva `fields`.
- [x] 2.3 Comprobar que el upsert de `TypeOrmExternalOpportunityCatalog` no toca las columnas `field_*`. Se verifica con una prueba e2e de ingesta: una convocatoria con área manual sigue igual después de un `sync`.

## 3. Datos etiquetados

- [x] 3.1 `ml/field-classifier/GUIA_ETIQUETADO.md`: definición de cada área, ejemplos reales que sí y que no, y reglas para casos difíciles. Se verifica con la guía aprobada por Shamir.
- [x] 3.2 `ml/field-classifier/export.mjs`: lee las convocatorias publicadas desde la API pública. Escribe `data/items.csv` (`id, title, institution, source`) y `data/rules.csv` con las etiquetas de las reglas. Se verifica con 480 filas (o las publicadas el día de la exportación) y sin columnas de sugerencias en `items.csv`.
- [x] 3.3 Etiquetador Claude: subagente `.claude/agents/field-annotator.md` (solo lee la guía y su lote, solo escribe su salida) e instrucciones en `prompts/`. Se verifica con `raw/claude/*.json` para todas las filas, valores dentro del catálogo y el modelo anotado.
- [x] 3.4 Etiquetador Gemini: `annotate_gemini.py` (versión fija, temperatura 0, esquema JSON, lotes de 50, clave desde `~/.config/oportunext/gemini.env`, sin imprimirla). Se verifica con `raw/gemini/*.json` para todas las filas y el modelo anotado.
- [x] 3.5 `split.py`: elige el piloto (50 al azar del entrenamiento) y el conjunto de prueba (~96, estratificación iterativa sobre las etiquetas del jurado, semilla fija) y guarda los hashes. Se verifica con los conjuntos sin intersección y la semilla y el hash registrados.
- [x] 3.6 Página de etiquetado con los modos «Etiquetar» (a ciegas), «Resolver» y «Revisar», que guarda el avance y exporta a `labels.csv` con la fecha y el modo. Se verifica etiquetando 3 filas de prueba y exportándolas.
- [x] 3.7 Shamir etiqueta a ciegas el piloto. `agreement.py` calcula α (MASI) y κ por área de cada LLM contra la persona y la coincidencia de errores entre LLM. Se verifica con el informe en `reports/piloto.md` y la decisión de qué LLM quedan en el jurado.
- [x] 3.8 Shamir etiqueta a ciegas el conjunto de prueba. Se verifica con 0 filas sin etiqueta y 0 dudas sin resolver.
- [x] 3.9 Consolidación del entrenamiento: se aceptan las coincidencias del jurado, Shamir resuelve los desacuerdos y revisa el 10 % al azar. Se verifica con `labels.csv` completo, validado por `export.mjs --check`, y el porcentaje corregido en la muestra informado.
- [x] 3.10 `cleanlab` sobre el entrenamiento y revisión de las sospechosas; `DATASHEET.md`. Se verifica con las sospechosas revisadas y la ficha escrita.

## 4. Entrenamiento y revisión del modelo

- [x] 4.1 `ml/field-classifier/train.py` (scikit-learn, `requirements.txt`):
  - guarda el conjunto de prueba en `test/field-eval/test-set.json`;
  - corre validación cruzada estratificada iterativa (5×3) con reglas, regresión logística y Naive Bayes;
  - calibra con sigmoide y fija los umbrales con predicciones fuera de partición;
  - exporta `model.json` (`fields-v1`) y `parity-fixtures.json`.
  - Se verifica con el reporte de la validación cruzada en `reports/cv.md`.
- [x] 4.2 Evaluación única sobre la prueba: F1 macro con intervalo de confianza por *bootstrap*, prueba pareada contra las reglas, F1 por área, idioma y fuente, y análisis de 20 errores. Se verifica con `reports/test.md`.
- [x] 4.3 `MODEL_CARD.md`, auditoría del subagente revisor (lista de hechos comprobables, en contexto aislado) y aprobación de Shamir según los criterios de aceptación de `design.md`. Se verifica con el informe de la auditoría y la aprobación registrados en el PR.
- [x] 4.4 `ml/field-classifier/README.md`: cómo reetiquetar, reentrenar y publicar una versión nueva. Se verifica corriendo los pasos tal como están escritos.

## 5. Clasificador

- [x] 5.1 `FieldClassifierPort` (clase abstracta en `application/ports`) con `modelVersion` y `classify(input) → { fields, confidence }`, más un adaptador determinista para las pruebas. Se verifica con `npm run lint:arch` en verde.
- [x] 5.2 `JsonFieldClassifier` (`infrastructure/out/field-classifier`): carga `model.json`, pide el vector e5 al `EmbeddingPort`, suma los indicadores de las reglas, calcula la sigmoide por área y aplica la regla de decisión D4. Sin el embedder esperado (desactivado, otra revisión o con fallas), clasifica solo con las reglas (`rules-v1`). Se verifica con la prueba de paridad contra `parity-fixtures.json` (diferencia ≤ 1e-6) y con pruebas de la caída a las reglas.

## 6. Job de clasificación

- [x] 6.1 `OpportunityFieldRepositoryPort` + `TypeOrmOpportunityFields`, con su mapper:
  - `candidates(today)`: externas, visibles, no manuales;
  - `saveClassifications(...)`: `UPDATE … WHERE field_source IS DISTINCT FROM 'manual'`.
  - Se verifica con una prueba e2e: no devuelve nativas ni manuales, y no pisa una manual.
- [x] 6.2 Caso de uso `ClassifyOpportunityFields`: idempotente por versión del modelo y hash; reporta `{ classified, unchanged, unclassified }`. Se verifica con pruebas unitarias del caso de uso con adaptadores en memoria: primera corrida, segunda sin cambios, versión nueva, título cambiado y manual respetada.
- [x] 6.3 `FieldClassificationScheduler`: corre al arrancar y cada `FIELD_CLASSIFICATION_INTERVAL_MINUTES` (por defecto 60, validado en la configuración y documentado en `.env.example`); no superpone corridas, y una falla queda en el log. Se verifica con pruebas unitarias del planificador: falla registrada, sin superposición.

## 7. Búsqueda pública

- [x] 7.1 Parámetro `field` en `searchQuerySchema`, `SearchCriteria.fields` y filtro SQL (`&&` o `any_field`). Se verifica con escenarios e2e en `opportunity-search.e2e-spec.ts`: un área, varias, sin clasificar, combinado con tipo, y área desconocida → 400.
- [x] 7.2 `fields` en el resumen y el detalle públicos, sin datos internos. Se verifica con la prueba e2e "Resultado con área" y comprobando que la respuesta no trae `fieldConfidence`, `fieldSource` ni `fieldModelVersion`.

## 8. Administración

- [x] 8.1 Caso de uso y endpoint `GET /admin/opportunities/field-review` (paginado, de la menor confianza a la mayor). Se verifica con pruebas e2e: la cola contiene las sin clasificar y las de confianza baja, y no las manuales; un voluntario o un gestor recibe 403 `FORBIDDEN`.
- [x] 8.2 Caso de uso y endpoint `PUT /admin/opportunities/:id/fields`. Se verifica con pruebas e2e: corrección → manual y fuera de la cola; inválida → 400 `VALIDATION_ERROR`; nativa → 400; inexistente → 404; y el job posterior no la cambia.

## 9. Evaluación en CI

- [x] 9.1 `test/field-eval/field-eval.eval.ts` y `npm run eval:fields`: F1 macro, micro y por área del modelo y de la línea base sobre `test-set.json`, con `MIN_MACRO_F1` fijado con la medición real (redondeada hacia abajo a 0,05) y comentado como en `matching-eval`. Se verifica con `npm run eval:fields` en verde, y en rojo si se sube el umbral a mano.
- [x] 9.2 Paso "Evaluación del clasificador de áreas" en `.github/workflows/ci.yml`. Se verifica con el CI del PR en verde, mostrando el paso. Hecho: el paso corrió en verde en el PR #55 (F1 macro 0,749) y en el release #56.

## 10. Verificación integrada

- [x] 10.1 En Railway `development`, después de fusionar:
  - el log muestra la primera clasificación;
  - `GET /opportunities?field=medical_sciences` devuelve resultados;
  - la cola de revisión responde.
  - Se verifica con las tres comprobaciones anotadas en el PR.
  - Hecho el 10/12/2026 en `development` y después en producción:
    - `?field=medical_sciences` devolvió 123;
    - 476 de las 480 clasificaciones coinciden con Python;
    - la cola de revisión respondió con 2 pendientes y la usó un administrador.
  - El log de Railway no mostró la línea «Classified…»; la clasificación se comprobó por los datos guardados.

## Workflow follow-up

- Cambio en `oportunext-frontend` (`add-filtro-area`): chips de Área, área en la tarjeta y el detalle, causas solo al filtrar voluntariados, pantalla de revisión del admin y texto del tour.
- Archivar este cambio con `/opsx:archive` después del release a `main`. Antes, archivar `add-busqueda-semantica`, que también tiene una delta sobre `convocatorias/busqueda`.

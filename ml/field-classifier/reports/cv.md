# Validación cruzada del clasificador por área

Generado el 10/12/2026 14:05 por `train.py`.

- **Datos:** 382 convocatorias del entrenamiento. La prueba no se usa.
- **Método:** estratificación iterativa, 5 particiones × 3 repeticiones. Las mismas particiones para todos los modelos.
- **Métrica:** F1 macro de las 7 áreas, con la regla de decisión D4.
- **Umbral:** en cada partición, cada modelo aprendido usa el mejor de cuatro (0,3 a 0,6). El umbral definitivo se fija después, con predicciones fuera de partición.

| Modelo | F1 macro (media) | Desv. estándar |
|---|---|---|
| Reglas de palabras clave | 0.801 | 0.046 |
| N-gramas (diseño original) | 0.607 | 0.037 |
| Embeddings solos | 0.796 | 0.030 |
| Híbrido, alpha=1/64 | 0.849 | 0.038 |
| Híbrido, alpha=1/256 ← elegido | 0.850 | 0.040 |
| Híbrido, alpha=1/1024 | 0.848 | 0.042 |

## Calibración y umbrales (predicciones fuera de partición)

- Calibración sigmoide por área. Umbrales: `τ_decisión` = 0.375, `τ_revisión` = 0.375.
- F1 macro con `τ_decisión`: 0.859.
- Clasifica (no deja `[]`) el 97%, con precisión 0.87.
- Por encima de `τ_revisión` queda el 97%, con precisión 0.869 (objetivo: ≥ 0.85; si no se alcanza, el umbral más preciso con cobertura ≥ 75%).

## Modelo exportado

- `src/modules/opportunity/infrastructure/out/field-classifier/model.json` (fields-v1), 32 KB.
- `src/modules/opportunity/infrastructure/out/field-classifier/parity-fixtures.json`: 20 casos para la prueba de paridad con TypeScript.
- `test/field-eval/test-set.json`: 98 convocatorias, sha256 `275cbeb57cea781e21fae5acc49eef256d070c723685a5859e02861fa08d967b`.

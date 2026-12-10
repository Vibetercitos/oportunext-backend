# Criterios de aceptación: análisis previo a la evaluación

10/12/2026. Shamir aprobó los criterios **antes** de evaluar el modelo sobre la prueba.

**Fuentes del análisis** (ninguna usa el desempeño del modelo sobre la prueba):
- las predicciones fuera de partición del híbrido sobre las 382 convocatorias del entrenamiento;
- la composición de la prueba: casos por área y por idioma, solo etiquetas;
- simulaciones con muestras de 98 convocatorias, el tamaño de la prueba, tomadas de esas predicciones.

## Composición de la prueba

- **Por área:** Naturales 22, Ingeniería 30, Salud 9, Agrarias 6, Sociales 36, Humanidades 10, Cualquier área 13.
- **Por idioma:** español 36, inglés 62.

## Probabilidad de cumplir cada criterio por variación de muestra

| # | Criterio | Dato del entrenamiento | Probabilidad de cumplirlo con 98 casos |
|---|---|---|---|
| 1 | F1 macro > reglas, p < 0,05 | diferencia +0,051 | 69 % |
| 2 | Ningún área con F1 < 0,50 sin justificación | área mínima: Naturales, 0,71 | 96 % |
| 3 | Brecha de F1 español/inglés ≤ 0,15 | brecha 0,074 (es 0,887; en 0,813) | 83 % |
| 4 | Cobertura ≥ 75 % y precisión ≥ 0,85 | cobertura 83 %, precisión 0,846 | 44 % |
| 4′ | Igual, con precisión ≥ 0,80 | — | 95 % |
| 5 | Paridad Python–TypeScript ≤ 1e-6 | se verifica en la implementación | — |
| 6 | `model.json` < 1 MB | 32 KB | ~100 % |

## Por qué el criterio 4 baja a 0,80

- **El 0,85 no tenía respaldo:** se fijó al escribir el diseño, sin datos ni una fuente.
- **Referencia:** contra el etiquetado de Shamir en la prueba, Claude tiene precisión 0,913 y Gemini 0,884. Esta comparación es de etiquetadores; no mide al modelo.
- **Qué significa un error en el producto:** casi siempre es una segunda área de más. En el área principal, el modelo acierta ~92 % en el entrenamiento. La convocatoria aparece en un filtro de más, pero no se esconde del que le corresponde.
- **La cola de revisión:** lo que queda por debajo de `τ_revisión` pasa igual al administrador.
- **El umbral `τ_revisión` se sigue eligiendo para 0,85**, como margen sobre el 0,80 exigido.

## Compromiso

Si algún criterio no se cumple, el resultado se reporta tal cual y no se reentrena mirando la prueba. Shamir decide después si aprueba el modelo con una justificación escrita en `MODEL_CARD.md`.

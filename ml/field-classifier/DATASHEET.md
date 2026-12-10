# Ficha del conjunto de datos: área académica de las convocatorias externas

Formato de *Datasheets for Datasets* (Gebru et al., 2021). Versión del 10/12/2026. La guía de etiquetado vigente es la v1.1; ver *Versiones de la guía*.

## Motivación

- **Para qué se creó:** para entrenar y evaluar el clasificador por área académica de oXtunity (cambio `add-clasificacion-areas`). Así, un estudiante puede filtrar las convocatorias externas por su área.
- **Quién lo creó:** el Grupo 4 de Taller de Aplicaciones Sociales (UNMSM). El etiquetado humano lo hizo Shamir y el automático, dos LLM (ver *Proceso de etiquetado*).
- **Financiamiento:** ninguno. Gemini se usó en el nivel gratuito de Google AI Studio.

## Composición

- **Qué es:** 480 convocatorias externas publicadas en oXtunity el 10/12/2026: becas, másteres, doctorados y estancias. Por fuente:
  - Erasmus Mundus, 199;
  - Fundación Carolina, 194;
  - DAAD, 84;
  - PRONABEC, 3.
- **Qué tiene cada fila:**
  - en `data/items.csv`: `id`, título, institución y fuente;
  - en `data/labels.csv`: la etiqueta, es decir, 1 o 2 áreas, o `any_field` sola.
- **Etiquetas:** 6 áreas de la clasificación OCDE (Manual de Frascati), con dos adaptaciones, más «Cualquier área». Las adaptaciones: informática va en Ingeniería y ciencia de los alimentos en Agrarias.
  - **Casos por área en las 480:** Ingeniería 159, Sociales 157, Naturales 85, Cualquier área 66, Humanidades 53, Salud 51, Agrarias 22.
  - **Número de áreas:** 367 filas tienen una sola y 113 tienen dos.
- **Particiones** (`data/splits.json`, semilla 20261210):
  - **prueba:** 98 convocatorias, por estratificación iterativa, sha256 `275cbeb5…967b`. Se pidieron 96 (`TEST_SIZE`), pero la estratificación de `iterstrat` ajusta el tamaño para equilibrar las áreas;
  - **entrenamiento:** 382;
  - **piloto:** 50 de las 382 del entrenamiento.
- **Datos personales:** no hay. Son textos públicos de convocatorias.
- **Desbalance:** Agrarias tiene 22 casos (6 en la prueba) y Salud 51 (9 en la prueba). Sus métricas por área tienen mucha varianza.

## Proceso de etiquetado

Todos los etiquetadores recibieron la guía `GUIA_ETIQUETADO.md` y solo vieron el título y la institución.

**Versiones de la guía:**
- **Los LLM etiquetaron con la v1.0.** Así lo registran sus 20 lotes en `raw/`. No se volvieron a correr con la v1.1, porque esa versión solo agrega aclaraciones y ejemplos, sin reglas nuevas, y esas aclaraciones ya coincidían con lo que hacían los LLM.
- **Shamir:**
  - etiquetó el piloto con la v1.0 y lo corrigió con la v1.1;
  - 7 de las 98 de prueba quedaron con la v1.0: las había marcado antes de la aclaración, entre las 09:45 y las 09:52. Ninguna cae en los casos que la v1.1 aclara (energía, materiales, minería, riesgos e instituciones conocidas), así que se dejaron como estaban, para no tocar la prueba;
  - las otras 91 y todo el entrenamiento son con la v1.1.
- Cada etiqueta de `data/human.jsonl` lleva su `guideVersion`.

1. **Jurado automático.** Dos familias de LLM, sin acceso a lo que puso el otro:
   - **Claude** (`claude-opus-5-5`): subagentes con contexto aislado; las instrucciones están en `prompts/annotator.md`.
   - **Gemini** (`gemini-3.6-flash`): temperatura 0 y esquema JSON.
     - Lotes 0–6: cuenta personal, en lotes de 50 convocatorias.
     - Lotes 7–9: cuenta UNMSM, en peticiones de 25, porque la cuota y la saturación del modelo lo impidieron de otra forma.

     Cada lote anota `itemsPerRequest`. La cuenta no queda en los lotes: se registra solo en esta ficha. Las dos cuentas usaron el mismo modelo y la misma versión (`modelVersion` = `gemini-3.6-flash`).

   Las respuestas originales quedan en `raw/`. Las reglas de palabras clave (`rules.mjs`) se usaron como línea base, no como etiquetador.
2. **Piloto, ronda 1** (50 convocatorias, a ciegas): Claude α = 0,667 y Gemini α = 0,658 (Krippendorff, distancia MASI). Los dos fallaban en las mismas convocatorias: 16, cuando por azar se esperaban 6,8. El problema era la guía, no los modelos.
   - Se pasó a la guía v1.1, con aclaraciones y sin reglas nuevas.
   - Se corrigieron 12 etiquetas del piloto. Las originales están en `data/human-piloto-ronda1.jsonl`.
   - Informe: `reports/piloto-ronda1.md`.
3. **Prueba** (98, a ciegas; 91 con la guía v1.1 y 7 con la v1.0): Claude α = 0,761 y Gemini α = 0,755. Los dos quedaron en el jurado (`reports/acuerdo-prueba.md`). Las etiquetas de los LLM sobre la prueba solo sirvieron para medirlos.
4. **Entrenamiento:**
   - si Claude y Gemini coincidían, se aceptó su etiqueta;
   - si no coincidían (36), Shamir resolvió viendo las propuestas;
   - Shamir revisó el 10 % de lo aceptado (30), al azar.
5. **Limpieza con cleanlab** (Northcutt et al., 2021), con las probabilidades fuera de partición del modelo: marcó 52 etiquetas sospechosas del entrenamiento. Shamir revisó cada una y corrigió 18 (`reports/sospechosas.md`).

**Origen de la etiqueta final:**
- **Prueba:** las 98 son de Shamir, a ciegas.
- **Entrenamiento, 382:**
  - 238 del jurado sin cambios;
  - 39 del piloto;
  - 26 de «Resolver»;
  - 27 de «Revisar»;
  - 52 revisadas como sospechosas.

  Las convocatorias tocadas por Shamir en el entrenamiento son 144, el 38 %.

## Limitaciones conocidas

- **Una sola persona.** No se puede reportar el acuerdo entre personas.
- **Efecto ancla en «Revisar».** Shamir corrigió 0 de 30. A ciegas, en la prueba, su etiqueta difería del consenso del jurado en el 24 % de los casos, casi siempre por la segunda área. Lo más probable es que la etiqueta ya marcada haya pesado (Berzak et al., 2016).

  Consecuencia: las 238 etiquetas aceptadas del jurado siguen el criterio de los LLM en la segunda área, que pone menos segundas áreas que Shamir. Eso explica parte de la distancia entre la validación cruzada (F1 0,850) y la prueba (0,747). Ver `MODEL_CARD.md`.
- **Un probable desliz en la prueba.** *Máster en Dirección y gestión de Servicios de Salud* está etiquetado como Ciencias Naturales, pero en la guía es un ejemplo de Salud. No se corrigió para no tocar la prueba después de ver resultados, y cuenta como error del modelo.
- **Solo texto.** La guía decide por título e institución. Las instituciones cuyo nombre no dice su disciplina, como Boehringer o Gerda Henkel, quedan en Cualquier área aunque se sepa a qué se dedican.

## Usos

- **Previsto:** entrenar y evaluar el clasificador por área de oXtunity.
- **No previsto:** clasificar programas fuera de estas fuentes sin volver a evaluar, o atribuir disciplinas a instituciones.

## Mantenimiento

Para reetiquetar o sumar convocatorias, ver `README.md`. El conjunto de prueba está congelado por su sha256 y el CI falla si cambia.

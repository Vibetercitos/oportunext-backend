# Piloto: acuerdo de los etiquetadores con la persona

Generado el 10/12/2026 09:52 por `agreement.py`. 50 convocatorias del piloto, etiquetadas a ciegas por Shamir (0 con duda).

## Acuerdo global

α de Krippendorff con distancia MASI. Umbral para quedarse en el jurado: α ≥ 0,667.

| Etiquetador | α (MASI) | Coincidencia exacta | Queda en el jurado |
|---|---|---|---|
| Claude | 0.667 | 64% | sí |
| Gemini | 0.658 | 62% | **no** |
| Reglas | 0.473 | 44% | no participa (línea base) |

Entre Claude y Gemini: α = 0.885.

## κ de Cohen por área

| Área | Casos (persona) | Claude | Gemini | Reglas |
|---|---|---|---|---|
| `natural_sciences` | 13 | 0.58 | 0.51 | 0.31 |
| `engineering` | 19 | 0.87 | 0.83 | 0.75 |
| `medical_sciences` | 10 | 0.86 | 0.81 | 0.65 |
| `agricultural_sciences` | 2 | 0.66 | 1.00 | 0.66 |
| `social_sciences` | 13 | 0.72 | 0.68 | 0.56 |
| `humanities` | 7 | 0.81 | 0.91 | 0.62 |
| `any_field` | 2 | 0.55 | 0.65 | 0.65 |

## ¿Fallan en las mismas convocatorias?

- Claude falla en 18 y Gemini en 19.
- Fallan los dos en 16 (si fueran independientes, se esperarían 6.8).
- En 15 de esas, los dos dan **la misma** etiqueta equivocada: el jurado la aceptaría sin pasar por la persona. Por eso se revisa al azar el 10 % de lo aceptado.

### Desacuerdos con la persona

| Convocatoria | Persona | Claude | Gemini |
|---|---|---|---|
| Máster en Periodismo, Investigación y Nuevas Herramientas Digitales de | humanities | social_sciences | social_sciences |
| Erasmus Mundus Joint Master Degree in Advanced Microscopy with Artific | engineering, natural_sciences | natural_sciences | engineering, natural_sciences |
| Erasmus Mundus Joint Master in Planetary Geosciences | engineering, natural_sciences | natural_sciences | natural_sciences |
| International Master of Science in Rural Development | agricultural_sciences | social_sciences | agricultural_sciences, social_sciences |
| Decentralised Smart Energy Systems 2.0 | engineering, natural_sciences | engineering | engineering |
| Máster Universitario en Energías Renovables y Sostenibilidad Energétic | engineering, natural_sciences | engineering | engineering |
| EMJM in Global Forestry | agricultural_sciences, natural_sciences | agricultural_sciences | agricultural_sciences |
| Hertie School: Human Rights Scholarship | medical_sciences | social_sciences | social_sciences |
| Gerda Henkel Foundation: Research Scholarships | humanities | any_field | humanities |
| International Master in Brain and Data Science | medical_sciences | engineering, medical_sciences | engineering, medical_sciences |
| Federal Ministry of Education and Research: Federal Training Assistanc | social_sciences | any_field | any_field |
| Master Universitario en Ingeniería Geológica | engineering | engineering, natural_sciences | engineering, natural_sciences |
| Nanomedicine for Drug Delivery | engineering, medical_sciences | engineering, medical_sciences | medical_sciences |
| Master Program in Advanced Materials Innovative Recycling AMIR EM | engineering, natural_sciences | engineering | engineering |
| Euro-Asian Joint Master Programme in Medical Technology and Healthcare | engineering, social_sciences | engineering, social_sciences | medical_sciences, social_sciences |
| Máster Universitario en Neuropsicología | medical_sciences | medical_sciences, social_sciences | medical_sciences, social_sciences |
| Flood Risk Management | engineering, natural_sciences | engineering, natural_sciences | engineering, social_sciences |
| Response_Able Futures; A European Joint Masters in Design and Care | humanities | humanities, social_sciences | humanities, social_sciences |
| Erasmus Mundus Joint Master in Sustainable Mineral and Metal Processin | engineering, natural_sciences | engineering | engineering |
| Boehringer Ingelheim Fonds: PhD Fellowships | medical_sciences | any_field | any_field |
| German Cancer Research Center (DKFZ): International PhD Programme | medical_sciences, natural_sciences | medical_sciences | medical_sciences |

## Decisión

Según la regla fijada en `design.md`, Gemini quedaría fuera del jurado (α 0,658 < 0,667). **No se aplicó**, por decisión de Shamir: los dos LLM fallan juntos en 16 convocatorias (se esperaban 6,8 si fueran independientes), y en 15 de ellas dan la misma etiqueta. Eso apunta a que la guía y el criterio de la persona no coincidían, más que a errores de los modelos.

Pasos que se tomaron:

1. **Guía v1.1**, con aclaraciones y sin reglas nuevas:
   - energía, materiales, minería y riesgos van solo en Ingeniería, salvo que el título nombre una ciencia;
   - las instituciones conocidas cuyo título no nombra disciplina van en Cualquier área.
2. **Corrección de las etiquetas del piloto** que contradecían la guía: las dos reglas anteriores y dos deslices. Las etiquetas originales, a ciegas, quedan en `data/human-piloto-ronda1.jsonl`; este informe se calculó con ellas.
3. **El jurado se decide sobre el conjunto de prueba**: las 98 etiquetadas a ciegas (91 con la guía v1.1 y 7 que Shamir había marcado antes con la v1.0), en `reports/acuerdo-prueba.md`. Las etiquetas de los LLM sobre la prueba solo sirven para medirlos y nunca entran al entrenamiento.

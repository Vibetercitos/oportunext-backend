# Acuerdo de los etiquetadores con la persona: conjunto de prueba

Generado el 10/12/2026 12:35 por `agreement.py`. 98 convocatorias del conjunto de prueba, etiquetadas a ciegas por Shamir (0 con duda).

## Acuerdo global

α de Krippendorff con distancia MASI. Umbral para quedarse en el jurado: α ≥ 0,667.

| Etiquetador | α (MASI) | Coincidencia exacta | Queda en el jurado |
|---|---|---|---|
| Claude | 0.761 | 72% | sí |
| Gemini | 0.755 | 72% | sí |
| Reglas | 0.514 | 50% | no participa (línea base) |

Entre Claude y Gemini: α = 0.894.

## κ de Cohen por área

| Área | Casos (persona) | Claude | Gemini | Reglas |
|---|---|---|---|---|
| `natural_sciences` | 22 | 0.68 | 0.71 | 0.39 |
| `engineering` | 30 | 0.83 | 0.86 | 0.75 |
| `medical_sciences` | 9 | 0.94 | 0.94 | 0.78 |
| `agricultural_sciences` | 6 | 0.79 | 0.79 | 0.65 |
| `social_sciences` | 36 | 0.84 | 0.80 | 0.63 |
| `humanities` | 10 | 0.89 | 0.84 | 0.59 |
| `any_field` | 13 | 0.91 | 0.86 | 0.69 |

## ¿Fallan en las mismas convocatorias?

- Claude falla en 27 y Gemini en 27.
- Fallan los dos en 21 (si fueran independientes, se esperarían 7.4).
- En 21 de esas, los dos dan **la misma** etiqueta equivocada: el jurado la aceptaría sin pasar por la persona. Por eso se revisa al azar el 10 % de lo aceptado.

### Desacuerdos con la persona

| Convocatoria | Persona | Claude | Gemini |
|---|---|---|---|
| Erasmus Mundus Masters in Journalism, Media and Globalisation (Mundus  | humanities, social_sciences | social_sciences | social_sciences |
| Erasmus Mundus Joint Master in Food Innovation and Product Design | agricultural_sciences | agricultural_sciences, engineering | agricultural_sciences |
| Máster de Formación Permanente en Dirección y gestión de Servicios de  | natural_sciences | medical_sciences | medical_sciences |
| EMerald Master in Georesources Engineering | engineering, natural_sciences | engineering | engineering, natural_sciences |
| Máster Universitario en Investigación Biomédica (INDITEX) | medical_sciences, natural_sciences | medical_sciences | medical_sciences |
| Prussian Cultural Heritage Foundation: Grant Programme | any_field | humanities | humanities |
| RE_PLAY: EUROPEAN JOINT MASTERS IN GAMES | humanities | engineering, humanities | engineering, humanities |
| Erasmus Mundus Joint Master in Insects as Solutions for a Sustainable  | agricultural_sciences, natural_sciences | natural_sciences | natural_sciences |
| sustainable ocean services and Marine EnviRonment | natural_sciences, social_sciences | natural_sciences | natural_sciences |
| Máster Universitario en Urbanismo, Planeamiento y Diseño Urbano (ABERT | engineering, social_sciences | social_sciences | social_sciences |
| Erasmus Mundus Joint Master in Multilingualism and Cultural Diversity | humanities, social_sciences | humanities | humanities |
| Human Diseases Models Morphological Phenotyping | medical_sciences | medical_sciences, natural_sciences | medical_sciences, natural_sciences |
| Master of Science in Coastal and Marine Engineering and Management | engineering | engineering | engineering, social_sciences |
| Erasmus Mundus Master in European Environmental Economics and Policy | natural_sciences, social_sciences | social_sciences | social_sciences |
| Master Universitario en Biotecnología (MB-UCO) | natural_sciences | natural_sciences | engineering, natural_sciences |
| Erasmus Mundus Joint Master Degree on Public Health in Disaster | medical_sciences, social_sciences | medical_sciences | medical_sciences |
| Quantum Technologies and Engineering Erasmus Mundus Master Plus | engineering | engineering, natural_sciences | engineering, natural_sciences |
| Master in Materials Science powEred by Large-Scale Facilities | natural_sciences | engineering | engineering |
| Máster Universitario en Biofísica y Biotecnología Cuantitativa | engineering, natural_sciences | natural_sciences | engineering, natural_sciences |
| Sustainable Information Technologies for Societies Joint Masters | engineering, social_sciences | engineering | engineering, social_sciences |
| Máster Oficial en Biotecnología y Bioingeniería (FUNDACIÓN RAMÓN ARECE | engineering, natural_sciences | engineering | engineering, natural_sciences |
| Copernicus Master in Digital Earth | engineering, natural_sciences | engineering | engineering, natural_sciences |
| Sustainable Biomass and Bioproducts Engineering | agricultural_sciences, engineering | engineering | engineering |
| Máster Universitario en Proyecto Avanzado de Arquitectura y Ciudad (FU | engineering | engineering, social_sciences | engineering, social_sciences |
| International Master in Security, Intelligence and Strategic Studies | engineering, social_sciences | social_sciences | social_sciences |
| European Union: Erasmus+ Mobility Project for Higher Education Teacher | social_sciences | any_field | any_field |
| Klassik Stiftung Weimar Fellowships | any_field | any_field | humanities |
| Alexander von Humboldt Foundation: International Climate Protection Fe | natural_sciences | natural_sciences | natural_sciences, social_sciences |
| Joint MSc Water Vulnerability Engineering in Spatial Sciences | engineering, natural_sciences | engineering, natural_sciences | engineering, social_sciences |
| Máster Universitario en Neurociencia: de la Investigación a la Clínica | medical_sciences, natural_sciences | medical_sciences, natural_sciences | medical_sciences |
| Máster Universitario en Geología aplicada a los recursos minerales y e | natural_sciences | engineering, natural_sciences | engineering, natural_sciences |
| Mechanics of Sustainable Materials and Structures | engineering, natural_sciences | engineering | engineering |
| Applied Biodiversity Management and Resilient Ecosystem Transitions | natural_sciences, social_sciences | natural_sciences | natural_sciences |

## Decisión

Quedan en el jurado: claude, gemini. Se aceptan las coincidencias entre los dos; los desacuerdos los resuelve Shamir.

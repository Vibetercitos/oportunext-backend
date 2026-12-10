# Evaluación única sobre el conjunto de prueba

Generado el 10/12/2026 13:55 por `evaluate.py`.

- **Modelo:** `fields-v1`, entrenado el 2026-12-10T13:55:01-0500.
- **Prueba:** 98 convocatorias etiquetadas a ciegas por Shamir, sha256 `275cbeb57cea781e21fae5acc49eef256d070c723685a5859e02861fa08d967b`.
- **Bootstrap:** 2000 remuestreos, semilla 20261210.

## Resultado

| | F1 macro | IC 95 % |
|---|---|---|
| Modelo híbrido | **0.744** | 0.643–0.806 |
| Reglas de palabras clave | 0.695 | — |

Diferencia modelo − reglas: +0.048, IC 95 % +0.003 a +0.097. *Bootstrap* pareado: p = 0.013, una cola: proporción de remuestreos donde el modelo no supera a las reglas.

El área principal predicha es correcta en el 88% de las convocatorias clasificadas.

**Advertencia:** las reglas se escribieron viendo los títulos de las 480 convocatorias, incluidas las de prueba. Su F1, y en parte el del híbrido, que las usa como rasgo, son optimistas.

## F1 por área

| Área | Casos | Modelo | Reglas |
|---|---|---|---|
| `natural_sciences` | 22 | 0.65 | 0.47 |
| `engineering` | 30 | 0.83 | 0.82 |
| `medical_sciences` | 9 | 0.73 | 0.80 |
| `agricultural_sciences` | 6 | 0.67 | 0.67 |
| `social_sciences` | 36 | 0.82 | 0.75 |
| `humanities` | 10 | 0.67 | 0.64 |
| `any_field` | 13 | 0.85 | 0.73 |

## Por idioma y fuente

| Grupo | Casos | F1 macro |
|---|---|---|
| Idioma es | 36 | 0.661 |
| Idioma en | 62 | 0.720 |
| Fuente daad | 19 | 0.605 |
| Fuente erasmus_mundus | 41 | 0.586 |
| Fuente fundacion_carolina | 37 | 0.803 |
| Fuente pronabec | 1 | 0.143 |

Cuando un grupo tiene pocos casos, su F1 macro es inestable: un área sin casos cuenta como 0.

## Cobertura

Con `τ_revisión` = 0.425, el 96% queda clasificado sin pasar por revisión, con precisión 0.809. El resto va a la cola de revisión del administrador.

## Criterios de aceptación

| Criterio | Valor | Cumple |
|---|---|---|
| F1 macro mayor que el de las reglas, p < 0,05 | 0.744 vs 0.695, p = 0.013 | sí |
| Ningún área con F1 < 0,50 sin justificación | ninguna | sí |
| Brecha de F1 entre español e inglés ≤ 0,15 | es 0.661, en 0.720 | sí |
| Cobertura ≥ 75 % con precisión ≥ 0,80 | 96% con precisión 0.809 | sí |
| Paridad Python y TypeScript | la verifica la prueba unitaria de JsonFieldClassifier | pendiente |
| model.json < 1 MB | 32 KB | sí |

## Errores (41 de 98; se muestran hasta 20)

| Convocatoria | Persona | Modelo | Confianza |
|---|---|---|---|
| Erasmus Mundus Masters in Journalism, Media and Globalisation (Mundus Journalism | social_sciences, humanities | social_sciences | 0.93 |
| Erasmus Mundus Joint Master in Food Innovation and Product Design | agricultural_sciences | agricultural_sciences, humanities | 0.96 |
| Máster de Formación Permanente en Dirección y gestión de Servicios de Salud | natural_sciences | medical_sciences, social_sciences | 1.00 |
| EMerald Master in Georesources Engineering | engineering, natural_sciences | engineering | 1.00 |
| Master Erasmus Mundus in Lexicography | humanities | social_sciences | 0.39 |
| Máster Universitario en Investigación Biomédica (INDITEX) | medical_sciences, natural_sciences | medical_sciences | 1.00 |
| Prussian Cultural Heritage Foundation: Grant Programme | any_field | humanities | 0.99 |
| RE_PLAY: EUROPEAN JOINT MASTERS IN GAMES | humanities | humanities, social_sciences | 0.61 |
| Master Universitario en Investigación y Diagnóstico de Enfermedades Tropicales | medical_sciences, natural_sciences | medical_sciences | 1.00 |
| Erasmus Mundus Joint Master in Insects as Solutions for a Sustainable Future | agricultural_sciences, natural_sciences | natural_sciences | 0.48 |
| Máster en Cultura de Paz, Resolución de Conflictos, Educación y Derechos Humanos | social_sciences | social_sciences, humanities | 1.00 |
| sustainable ocean services and Marine EnviRonment | natural_sciences, social_sciences | natural_sciences | 0.93 |
| Máster Universitario en Urbanismo, Planeamiento y Diseño Urbano (ABERTIS) | social_sciences, engineering | humanities, engineering | 0.94 |
| Master of Science in Coastal and Marine Engineering and Management | engineering | engineering, natural_sciences | 0.99 |
| Erasmus Mundus Master in European Environmental Economics and Policy | social_sciences, natural_sciences | social_sciences | 0.98 |
| Master Universitario en Biotecnología (MB-UCO) | natural_sciences | medical_sciences | 0.46 |
| Erasmus Mundus Joint Master Degree on Public Health in Disaster | medical_sciences, social_sciences | medical_sciences | 1.00 |
| Teaching, designing, managing, foreign Language learning for a Multicultural and | social_sciences, humanities | humanities, engineering | 0.93 |
| Erasmus Mundus Master Nanoscience and Nanotechnology | natural_sciences, engineering | engineering | 0.96 |
| Master in Materials Science powEred by Large-Scale Facilities | natural_sciences | engineering | 0.98 |

# Delta de especificación: convocatorias (búsqueda)

## ADDED Requirements

### Requirement: Filtro por área académica
El sistema SHALL permitir filtrar la búsqueda por una o más áreas académicas, combinable con los demás filtros. Una convocatoria cumple el filtro si tiene alguna de las áreas pedidas o si tiene "Cualquier área". Las convocatorias sin área no cumplen ningún filtro de área, pero siguen apareciendo sin él.

#### Scenario: Filtrar por un área
- **WHEN** el estudiante filtra por "Ciencias médicas y de la salud"
- **THEN** el sistema devuelve las convocatorias visibles con esa área, más las de "Cualquier área"

#### Scenario: Varias áreas
- **WHEN** el estudiante filtra por "Ingeniería y tecnología" y "Ciencias naturales"
- **THEN** el sistema devuelve las convocatorias visibles con al menos una de esas áreas, más las de "Cualquier área"

#### Scenario: Convocatoria sin clasificar
- **WHEN** una convocatoria visible no tiene área
- **THEN** no aparece al filtrar por un área, pero sí en la búsqueda sin filtro de área

#### Scenario: Combinado con otros filtros
- **WHEN** el estudiante filtra por un área y por el tipo "Beca"
- **THEN** el sistema devuelve solo las becas que cumplen el filtro de área

#### Scenario: Área desconocida
- **WHEN** la búsqueda pide un área que no existe
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR`

### Requirement: Área visible en los resultados y el detalle
El sistema SHALL incluir las áreas académicas de cada convocatoria en los resultados de búsqueda y en su detalle, como una lista vacía si no tiene. SHALL omitir la confianza, la versión del modelo y si el área fue corregida a mano.

#### Scenario: Resultado con área
- **WHEN** el estudiante busca y una convocatoria visible tiene áreas
- **THEN** el resultado y el detalle de esa convocatoria incluyen sus áreas y ningún dato interno de la clasificación

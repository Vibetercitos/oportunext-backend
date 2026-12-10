# Delta de especificación: convocatorias (búsqueda)

## MODIFIED Requirements

### Requirement: Búsqueda por texto y filtros
El sistema SHALL permitir buscar convocatorias por texto libre, sin distinguir mayúsculas ni tildes, sobre el título, la descripción y las habilidades, y filtrar por categoría, modalidad, franja horaria y fechas, combinando varios filtros a la vez. Cuando hay texto, el sistema SHALL encontrar también las convocatorias con un significado cercano aunque no compartan palabras, y SHALL ordenar el resultado por relevancia, combinando la coincidencia de palabras con la similitud de significado.

#### Scenario: Búsqueda sin filtros
- **WHEN** el voluntario busca sin aplicar ningún filtro
- **THEN** el sistema devuelve, paginadas, las convocatorias visibles de la más reciente a la más antigua

#### Scenario: Búsqueda por texto
- **WHEN** el voluntario busca "educacion" sin tilde
- **THEN** el sistema devuelve las convocatorias que mencionan "educación" en el título, la descripción o las habilidades

#### Scenario: Varios filtros combinados
- **WHEN** el voluntario aplica más de un filtro a la vez
- **THEN** el sistema devuelve solo las convocatorias que cumplen todos los filtros aplicados

#### Scenario: Filtro por franja horaria
- **WHEN** el voluntario filtra por "fines de semana"
- **THEN** el sistema devuelve las convocatorias que tienen esa franja entre las suyas

#### Scenario: Búsqueda por significado
- **WHEN** el voluntario busca "ayudar a niños" y existe la convocatoria visible "Mentoría escolar", que no contiene esas palabras
- **THEN** "Mentoría escolar" aparece entre los tres primeros resultados

#### Scenario: Sin regresión en coincidencias exactas
- **WHEN** el voluntario busca palabras que aparecen en el título de una convocatoria visible
- **THEN** esa convocatoria aparece entre los tres primeros resultados

#### Scenario: Modelo no disponible
- **WHEN** el modelo de significado no está disponible al buscar por texto
- **THEN** el sistema responde con las coincidencias de palabras, ordenadas por relevancia, sin error

#### Scenario: Texto con "cerca de mí" o calendario
- **WHEN** el voluntario busca por texto con "cerca de mí" o con un rango de fecha de cierre
- **THEN** el resultado incluye las coincidencias por palabras y por significado, ordenadas por distancia o por fecha de cierre respectivamente

## ADDED Requirements

### Requirement: Vectores de las convocatorias
El sistema SHALL calcular fuera de la petición del voluntario la representación de significado de cada convocatoria visible, y SHALL recalcularla solo cuando cambie su texto o el modelo.

#### Scenario: Convocatoria nueva
- **WHEN** se publica una convocatoria o la ingesta trae una nueva
- **THEN** en la siguiente corrida del job queda vectorizada, y mientras tanto aparece por coincidencia de palabras

#### Scenario: Corrida sin cambios
- **WHEN** el job corre y ninguna convocatoria visible cambió su texto
- **THEN** no recalcula ni escribe ningún vector

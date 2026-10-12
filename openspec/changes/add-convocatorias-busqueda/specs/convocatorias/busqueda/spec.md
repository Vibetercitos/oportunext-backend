# Spec Delta

## Purpose

Dejar que un voluntario encuentre convocatorias publicadas y vigentes por texto, filtros y ubicación, y vea el detalle de una de ellas.

## ADDED Requirements

### Requirement: Solo convocatorias publicadas y vigentes son visibles
El sistema SHALL incluir en la búsqueda, el mapa y "cerca de mí" únicamente convocatorias en estado *publicada* y no vencidas.

#### Scenario: Convocatoria dada de baja o vencida excluida
- **WHEN** una convocatoria está *dada de baja* o vencida
- **THEN** no aparece en los resultados de búsqueda, mapa ni "cerca de mí"

### Requirement: Convocatorias de organizaciones desactivadas no son visibles
El sistema SHALL excluir de la búsqueda, el mapa, "cerca de mí" y el detalle las convocatorias de una organización desactivada, y SHALL volver a incluirlas cuando la organización se reactiva.

#### Scenario: Organización desactivada
- **WHEN** el administrador desactiva una organización con convocatorias publicadas
- **THEN** esas convocatorias dejan de aparecer en la búsqueda, el mapa, "cerca de mí" y el detalle

#### Scenario: Organización reactivada
- **WHEN** el administrador reactiva la organización
- **THEN** sus convocatorias publicadas y vigentes vuelven a aparecer

### Requirement: Búsqueda por texto y filtros
El sistema SHALL permitir buscar convocatorias por texto libre y filtrar por área, modalidad, horario y fecha, combinando varios filtros a la vez.

#### Scenario: Búsqueda sin filtros
- **WHEN** el voluntario busca sin aplicar ningún filtro
- **THEN** el sistema devuelve las convocatorias publicadas y vigentes, de la más reciente a la más antigua

#### Scenario: Varios filtros combinados
- **WHEN** el voluntario aplica más de un filtro a la vez
- **THEN** el sistema devuelve solo las convocatorias que cumplen todos los filtros aplicados

### Requirement: Filtro por ubicación
El sistema SHALL permitir filtrar por departamento y, opcionalmente, provincia y distrito, y SHALL permitir incluir convocatorias virtuales en el resultado cuando el voluntario lo pide explícitamente.

#### Scenario: Filtro por departamento
- **WHEN** el voluntario filtra por un departamento
- **THEN** el sistema devuelve solo las convocatorias presenciales o híbridas ubicadas en ese departamento, más las virtuales si el voluntario marcó "incluir virtuales"

#### Scenario: Virtuales excluidas por defecto
- **WHEN** el voluntario filtra por ubicación sin marcar "incluir virtuales"
- **THEN** las convocatorias virtuales no aparecen en el resultado

### Requirement: "Cerca de mí"
El sistema SHALL permitir ordenar las convocatorias presenciales o híbridas por distancia a un punto de referencia, dentro de un radio de 5, 10, 25 o 50 km, mostrando la distancia de cada una. El punto de referencia es la ubicación actual del navegador si el voluntario la comparte, o el distrito de su perfil si no.

#### Scenario: Con permiso de ubicación del navegador
- **WHEN** el voluntario activa "cerca de mí" y comparte su ubicación actual
- **THEN** el sistema calcula la distancia desde esa ubicación y no la guarda

#### Scenario: Sin permiso de ubicación del navegador
- **WHEN** el voluntario activa "cerca de mí" sin compartir su ubicación actual
- **THEN** el sistema usa el distrito de su perfil como punto de referencia

#### Scenario: Fuera del radio elegido
- **WHEN** una convocatoria presencial o híbrida está más lejos que el radio elegido
- **THEN** no aparece en el resultado de "cerca de mí"

#### Scenario: Convocatorias virtuales fuera de "cerca de mí"
- **WHEN** el voluntario usa "cerca de mí"
- **THEN** las convocatorias virtuales no se incluyen, porque no tienen ubicación con la que calcular distancia

### Requirement: Detalle de una convocatoria
El sistema SHALL devolver toda la información de una convocatoria publicada: datos generales, ubicación (si tiene) y la distancia al voluntario cuando esté disponible.

#### Scenario: Ver el detalle
- **WHEN** el voluntario pide el detalle de una convocatoria publicada y vigente
- **THEN** el sistema devuelve toda su información, su ubicación en el mapa si la tiene, y la distancia al voluntario si se puede calcular

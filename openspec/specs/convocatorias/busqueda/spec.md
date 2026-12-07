# convocatorias/busqueda Specification

## Purpose
Dejar que un voluntario encuentre convocatorias publicadas y vigentes por texto, filtros y ubicación, y vea el detalle de una de ellas.

## Requirements

### Requirement: Solo convocatorias publicadas y vigentes son visibles
El sistema SHALL incluir en la búsqueda, el mapa, "cerca de mí" y el detalle únicamente convocatorias en estado `published` cuya fecha de cierre no pasó (en la zona horaria `America/Lima`).

#### Scenario: Convocatoria dada de baja o vencida excluida
- **WHEN** una convocatoria está dada de baja, cerrada por vencimiento o en borrador
- **THEN** no aparece en los resultados de búsqueda, mapa ni "cerca de mí", y su detalle responde 404 con el código `NOT_FOUND`

### Requirement: Convocatorias de organizaciones desactivadas no son visibles
El sistema SHALL excluir de la búsqueda, el mapa, "cerca de mí" y el detalle las convocatorias de una organización desactivada, y SHALL volver a incluirlas cuando la organización se reactiva.

#### Scenario: Organización desactivada
- **WHEN** el administrador desactiva una organización con convocatorias publicadas
- **THEN** esas convocatorias dejan de aparecer en la búsqueda, el mapa, "cerca de mí" y el detalle

#### Scenario: Organización reactivada
- **WHEN** el administrador reactiva la organización
- **THEN** sus convocatorias publicadas y vigentes vuelven a aparecer

### Requirement: Búsqueda por texto y filtros
El sistema SHALL permitir buscar convocatorias por texto libre, sin distinguir mayúsculas ni tildes, sobre el título, la descripción y las habilidades, y filtrar por categoría, modalidad, franja horaria y fechas, combinando varios filtros a la vez.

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

### Requirement: Filtro por ubicación
El sistema SHALL permitir filtrar por departamento, provincia o distrito de la división territorial del INEI, y SHALL incluir las convocatorias virtuales en ese resultado solo cuando el voluntario lo pide explícitamente.

#### Scenario: Filtro por departamento
- **WHEN** el voluntario filtra por un departamento
- **THEN** el sistema devuelve solo las convocatorias presenciales o híbridas ubicadas en ese departamento, más las virtuales si el voluntario marcó "incluir virtuales"

#### Scenario: Virtuales excluidas por defecto
- **WHEN** el voluntario filtra por ubicación sin marcar "incluir virtuales"
- **THEN** las convocatorias virtuales no aparecen en el resultado

### Requirement: "Cerca de mí"
El sistema SHALL permitir ordenar las convocatorias presenciales o híbridas por distancia a un punto de referencia, dentro de un radio de 5, 10, 25 o 50 km, mostrando la distancia de cada una. El punto de referencia es la ubicación actual del navegador si el voluntario la comparte, o el punto central del distrito de su perfil si no.

#### Scenario: Con permiso de ubicación del navegador
- **WHEN** el voluntario activa "cerca de mí" y comparte su ubicación actual
- **THEN** el sistema calcula la distancia desde esa ubicación, ordena por distancia y no guarda la ubicación

#### Scenario: Sin permiso de ubicación del navegador
- **WHEN** el voluntario activa "cerca de mí" sin compartir su ubicación actual
- **THEN** el sistema usa el punto central del distrito de su perfil como referencia y lo indica en la respuesta

#### Scenario: Perfil sin distrito
- **WHEN** el voluntario activa "cerca de mí" sin compartir su ubicación y su perfil no tiene un distrito reconocible
- **THEN** el sistema responde 400 con el código `PROFILE_LOCATION_MISSING`

#### Scenario: Fuera del radio elegido
- **WHEN** una convocatoria presencial o híbrida está más lejos que el radio elegido
- **THEN** no aparece en el resultado de "cerca de mí"

#### Scenario: Convocatorias virtuales fuera de "cerca de mí"
- **WHEN** el voluntario usa "cerca de mí"
- **THEN** las convocatorias virtuales no se incluyen, porque no tienen ubicación con la que calcular distancia

### Requirement: Detalle de una convocatoria
El sistema SHALL devolver la información pública de una convocatoria visible: datos generales, organización, imágenes, ubicación si la tiene y la distancia al voluntario cuando se puede calcular. SHALL omitir los datos internos, como quién la creó.

#### Scenario: Ver el detalle
- **WHEN** el voluntario pide el detalle de una convocatoria visible
- **THEN** el sistema devuelve su información pública, su ubicación en el mapa si la tiene y la distancia al voluntario si se puede calcular

### Requirement: Convocatorias en el perfil de la organización
El sistema SHALL mostrar en el perfil de una organización sus convocatorias visibles.

#### Scenario: Perfil con convocatorias publicadas
- **WHEN** alguien abre el perfil de una organización que tiene convocatorias publicadas y vigentes
- **THEN** el perfil las lista con su título y su categoría

### Requirement: Explorar convocatorias sin sesión
El sistema SHALL permitir buscar convocatorias visibles y ver su detalle sin iniciar sesión. Un visitante sin sesión SHALL recibir la misma información pública que un voluntario. Las acciones (postular, recomendaciones, perfiles) SHALL seguir requiriendo sesión.

#### Scenario: Enlace compartido abierto sin cuenta
- **WHEN** un visitante sin sesión pide el detalle de una convocatoria visible
- **THEN** el sistema devuelve su información pública, igual que a un voluntario

#### Scenario: "Cerca de mí" según el perfil sin sesión
- **WHEN** un visitante sin sesión busca con `near=profile`
- **THEN** el sistema responde 400 con el código `PROFILE_LOCATION_MISSING`, porque no tiene distrito de perfil

#### Scenario: Token inválido
- **WHEN** la petición trae un token vencido o inválido
- **THEN** el sistema responde 401, para que el cliente renueve la sesión

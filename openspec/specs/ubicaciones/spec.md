# ubicaciones Specification

## Purpose
Ofrecer la división territorial del Perú del INEI (departamentos, provincias y distritos, con el punto central de cada distrito) como dato de referencia para ubicar convocatorias y calcular distancias.

## Requirements

### Requirement: Consultar la división territorial
El sistema SHALL permitir que cualquier usuario con sesión liste los departamentos, las provincias de un departamento y los distritos de una provincia, con su código del INEI y su nombre, ordenados alfabéticamente.

#### Scenario: Provincias de un departamento
- **WHEN** un usuario con sesión pide las provincias del departamento de Cusco
- **THEN** el sistema responde 200 con las provincias de Cusco, cada una con su código y su nombre

#### Scenario: Departamento o provincia inexistente
- **WHEN** un usuario pide las provincias de un código de departamento que no existe
- **THEN** el sistema responde 404 con el código `NOT_FOUND`

### Requirement: Punto central de cada distrito
El sistema SHALL conocer el punto central de cada distrito, y SHALL usar el de su provincia cuando el distrito no lo tiene, para que otras capabilities puedan calcular distancias desde un distrito.

#### Scenario: Distrito sin coordenadas propias
- **WHEN** se pide el punto central de un distrito que no tiene coordenadas en los datos de referencia
- **THEN** el sistema devuelve el punto central de su provincia

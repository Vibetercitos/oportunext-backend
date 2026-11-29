# Spec Delta

## MODIFIED Requirements

### Requirement: Rubro/categoría desde catálogo compartido
El sistema SHALL guardar el rubro de la organización como una lista de hasta 3 causas del catálogo único de causas (educación, medio ambiente, salud, cultura, animales y alimentación), el mismo que usan los intereses del voluntario y las convocatorias.

#### Scenario: Rubro válido
- **WHEN** un gestor envía de 1 a 3 causas del catálogo
- **THEN** el sistema las guarda, sin repetidas

#### Scenario: Rubro fuera de catálogo
- **WHEN** un gestor envía una causa que no está en el catálogo
- **THEN** el sistema rechaza la actualización sin persistir cambios parciales

#### Scenario: Más de 3 causas
- **WHEN** un gestor envía más de 3 causas
- **THEN** el sistema rechaza la actualización sin persistir cambios parciales

#### Scenario: Rubro con un solo valor
- **WHEN** un gestor envía un único rubro con el formato anterior, incluso con los códigos en español
- **THEN** el sistema lo guarda como una lista de una causa

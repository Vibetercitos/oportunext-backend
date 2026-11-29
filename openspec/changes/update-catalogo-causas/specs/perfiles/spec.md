# Spec Delta

## MODIFIED Requirements

### Requirement: Habilidades, intereses y disponibilidad
El sistema SHALL permitir que el voluntario guarde habilidades sugeridas por catálogo y habilidades de texto libre, intereses tomados del catálogo único de causas (educación, medio ambiente, salud, cultura, animales y alimentación), el mismo que usan las convocatorias y las organizaciones, y disponibilidad desde un catálogo de opciones.

#### Scenario: Guardar habilidades mixtas
- **WHEN** el voluntario envía habilidades de catálogo y habilidades de texto libre válidas
- **THEN** el sistema las guarda preservando su origen

#### Scenario: Guardar intereses del catálogo
- **WHEN** el voluntario envía intereses del catálogo de causas, incluido animales
- **THEN** el sistema los guarda asociados a su perfil, sin repetidos

#### Scenario: Intereses con los códigos anteriores
- **WHEN** el voluntario envía intereses con los códigos anteriores en español, como `educacion` o `medio_ambiente`
- **THEN** el sistema los guarda con el código equivalente del catálogo

#### Scenario: Interés fuera del catálogo
- **WHEN** el voluntario envía un interés que no corresponde a ninguna causa del catálogo
- **THEN** el sistema rechaza la actualización sin persistir cambios parciales

#### Scenario: Disponibilidad inválida
- **WHEN** el voluntario envía una disponibilidad fuera del catálogo
- **THEN** el sistema rechaza la actualización sin persistir cambios parciales

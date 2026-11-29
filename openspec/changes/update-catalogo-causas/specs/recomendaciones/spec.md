# Spec Delta

## ADDED Requirements

### Requirement: Causa según el catálogo único
El sistema SHALL comparar la causa de cada convocatoria con los intereses del voluntario usando el catálogo único de causas, de modo que cualquiera de sus causas, incluida animales, pueda sumar en el puntaje.

#### Scenario: Interés por animales
- **WHEN** un voluntario interesado en animales pide recomendaciones y hay una convocatoria de animales candidata
- **THEN** esa convocatoria suma en el componente de causa y su explicación menciona la causa

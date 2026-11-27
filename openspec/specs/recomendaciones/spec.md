# recomendaciones Specification

## Purpose
Recomendar a cada voluntario las convocatorias que mejor se ajustan a su perfil, explicar por qué y dejar la traza necesaria para medir y mejorar el Matching IA (ADR-018).

## Requirements

### Requirement: Recomendaciones personalizadas
El sistema SHALL recomendar al voluntario hasta 10 convocatorias visibles ordenadas por un puntaje de 0 a 100 calculado con su perfil: habilidades, intereses, disponibilidad y distrito.

#### Scenario: Recomendaciones para un perfil completo
- **WHEN** un voluntario con perfil completo pide sus recomendaciones
- **THEN** el sistema devuelve convocatorias visibles ordenadas de mayor a menor puntaje, cada una con su puntaje

#### Scenario: Solo convocatorias visibles y a las que no postuló
- **WHEN** existen convocatorias en borrador, vencidas, dadas de baja, de organizaciones inactivas o a las que el voluntario ya postuló
- **THEN** ninguna de ellas aparece entre sus recomendaciones

#### Scenario: Presencial lejana
- **WHEN** una convocatoria presencial o híbrida está a más de 50 km del distrito del perfil
- **THEN** no aparece entre las recomendaciones, y una virtual de la misma causa sí puede aparecer

#### Scenario: Solo voluntarios
- **WHEN** un gestor o un administrador pide recomendaciones
- **THEN** el sistema responde 403

### Requirement: Explicación de cada recomendación
El sistema SHALL acompañar cada recomendación con razones y advertencias tomadas de los datos que pesaron en su puntaje, y SHALL NOT dar razones que no correspondan a esos datos.

#### Scenario: Razones de la coincidencia
- **WHEN** una convocatoria coincide con el perfil en habilidades y en causa
- **THEN** sus razones nombran las habilidades en común y la causa

#### Scenario: Horario incompatible
- **WHEN** las franjas de la convocatoria no coinciden con la disponibilidad del voluntario
- **THEN** la convocatoria puede recomendarse con menor puntaje y con la advertencia de que el horario no coincide

#### Scenario: Perfil incompleto
- **WHEN** un voluntario sin perfil o con el perfil incompleto pide recomendaciones
- **THEN** el sistema responde con una advertencia que le pide completar su perfil

### Requirement: Variedad de organizaciones
El sistema SHALL incluir como máximo 2 convocatorias de una misma organización entre las recomendaciones.

#### Scenario: Una organización con muchas convocatorias afines
- **WHEN** una organización tiene más de 2 convocatorias con alto puntaje para el voluntario
- **THEN** solo sus 2 de mayor puntaje aparecen entre las recomendaciones

### Requirement: Registro de las recomendaciones
El sistema SHALL registrar cada recomendación servida con la versión del modelo y el puntaje de cada componente, sin datos personales identificables más allá del identificador del voluntario.

#### Scenario: Recomendación registrada
- **WHEN** el sistema devuelve recomendaciones a un voluntario
- **THEN** guarda una fila por recomendación con la versión del modelo, el puntaje total y el de cada componente

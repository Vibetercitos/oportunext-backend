# Spec Delta

## MODIFIED Requirements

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

#### Scenario: Distrito no reconocido
- **WHEN** el perfil tiene departamento, provincia y distrito, pero no coinciden con el catálogo de ubicaciones
- **THEN** el sistema recomienda sin filtrar por distancia y responde con una advertencia que le pide elegir su distrito en el perfil

### Requirement: Registro de las recomendaciones
El sistema SHALL registrar cada recomendación servida con la versión del modelo y el puntaje de cada componente, sin datos personales identificables más allá del identificador del voluntario. Cada registro SHALL incluir además su posición en la lista y la latencia de la petición en milisegundos.

#### Scenario: Recomendación registrada
- **WHEN** el sistema devuelve recomendaciones a un voluntario
- **THEN** guarda una fila por recomendación con la versión del modelo, el puntaje total y el de cada componente

#### Scenario: Posición y latencia
- **WHEN** el sistema devuelve 3 recomendaciones en una misma petición
- **THEN** las 3 filas guardan la misma latencia y las posiciones 1, 2 y 3 en el orden mostrado

#### Scenario: Identificador en la respuesta
- **WHEN** el voluntario recibe sus recomendaciones
- **THEN** cada recomendación incluye el identificador de su registro

## ADDED Requirements

### Requirement: Clic en una recomendación
El sistema SHALL permitir que el voluntario marque que abrió una de sus recomendaciones, guardando el momento del primer clic.

#### Scenario: Primer clic
- **WHEN** el voluntario marca el clic en una recomendación suya
- **THEN** el sistema responde 204 y guarda el momento del clic

#### Scenario: Clic repetido
- **WHEN** el voluntario marca de nuevo el clic en la misma recomendación
- **THEN** el sistema responde 204 y conserva el momento del primer clic

#### Scenario: Recomendación de otro voluntario
- **WHEN** un voluntario marca el clic en una recomendación que no es suya o que no existe
- **THEN** el sistema responde 404 y no cambia ningún registro

#### Scenario: Solo voluntarios
- **WHEN** un gestor o un administrador marca un clic
- **THEN** el sistema responde 403

### Requirement: Evaluación fuera de línea del Matching IA
El repositorio SHALL incluir un conjunto de evaluación con perfiles sintéticos, un catálogo fijo de convocatorias y las relevantes marcadas para cada perfil, y la integración continua SHALL fallar si la *precision@5* promedio del Matching IA baja del mínimo registrado.

#### Scenario: Precisión sobre el mínimo
- **WHEN** la integración continua evalúa el Matching IA con el conjunto de evaluación
- **THEN** calcula *precision@3* y *precision@5* promedio y pasa si la *precision@5* alcanza el mínimo registrado

#### Scenario: Cambio de pesos que empeora
- **WHEN** un cambio de pesos o de reglas baja la *precision@5* promedio del mínimo registrado
- **THEN** la integración continua falla

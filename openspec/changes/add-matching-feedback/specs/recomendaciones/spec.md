# Spec Delta

## MODIFIED Requirements

### Requirement: Registro de las recomendaciones
El sistema SHALL registrar cada recomendación servida con la versión del modelo y el puntaje de cada componente, sin datos personales identificables más allá del identificador del voluntario. Cada registro SHALL incluir además el identificador de la petición, la posición en la lista y la latencia de la petición en milisegundos.

#### Scenario: Recomendación registrada
- **WHEN** el sistema devuelve recomendaciones a un voluntario
- **THEN** guarda una fila por recomendación con la versión del modelo, el puntaje total y el de cada componente

#### Scenario: Petición, posición y latencia
- **WHEN** el sistema devuelve 3 recomendaciones en una misma petición
- **THEN** las 3 filas comparten el identificador de la petición y la latencia, y sus posiciones son 1, 2 y 3 en el orden mostrado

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

### Requirement: Postulaciones atribuidas a recomendaciones
El sistema SHALL contar una postulación como venida de una recomendación cuando el mismo voluntario postuló a esa convocatoria dentro de los 14 días siguientes a que se le recomendó.

#### Scenario: Postulación dentro del plazo
- **WHEN** un voluntario postula a una convocatoria 3 días después de que se le recomendó
- **THEN** esa postulación cuenta como atribuida a la recomendación

#### Scenario: Postulación fuera del plazo o sin recomendación
- **WHEN** un voluntario postula a una convocatoria 20 días después de que se le recomendó, o sin que se le haya recomendado
- **THEN** esa postulación no cuenta como atribuida

#### Scenario: Recomendada varias veces
- **WHEN** a un voluntario se le recomendó la misma convocatoria en varias visitas y luego postuló
- **THEN** la postulación cuenta una sola vez

### Requirement: Métricas del Matching IA para el administrador
El sistema SHALL mostrar al administrador, por versión del modelo y para un período de días, las recomendaciones servidas, los clics, la tasa de clics, las postulaciones atribuidas y la tasa de postulación, sin datos personales.

#### Scenario: Métricas del período
- **WHEN** el administrador pide las métricas de los últimos 30 días
- **THEN** recibe una fila por versión del modelo con recomendaciones servidas, clics, tasa de clics, postulaciones atribuidas y tasa de postulación, sin identificadores de voluntarios

#### Scenario: Período sin recomendaciones
- **WHEN** no se sirvieron recomendaciones en el período
- **THEN** el sistema devuelve una lista vacía

#### Scenario: Período fuera de rango
- **WHEN** el administrador pide un período menor que 1 o mayor que 365 días
- **THEN** el sistema responde 400

#### Scenario: Solo administradores
- **WHEN** un voluntario o un gestor pide las métricas
- **THEN** el sistema responde 403

### Requirement: Evaluación fuera de línea del Matching IA
El repositorio SHALL incluir un conjunto de evaluación con perfiles sintéticos, un catálogo fijo de convocatorias y las relevantes marcadas para cada perfil, y la integración continua SHALL fallar si la *precision@5* promedio del Matching IA baja del mínimo registrado.

#### Scenario: Precisión sobre el mínimo
- **WHEN** la integración continua evalúa el Matching IA con el conjunto de evaluación
- **THEN** calcula *precision@3* y *precision@5* promedio y pasa si la *precision@5* alcanza el mínimo registrado

#### Scenario: Cambio de pesos que empeora
- **WHEN** un cambio de pesos o de reglas baja la *precision@5* promedio del mínimo registrado
- **THEN** la integración continua falla

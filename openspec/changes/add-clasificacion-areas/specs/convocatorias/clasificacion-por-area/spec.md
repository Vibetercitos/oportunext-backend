# Delta de especificación: convocatorias (clasificación por área)

## Purpose

Asignar a cada convocatoria externa el área académica de la que trata, con un clasificador entrenado y corregible por el administrador, para que los estudiantes puedan encontrar becas por tema.

## ADDED Requirements

### Requirement: Áreas académicas
El sistema SHALL usar como áreas académicas las seis áreas de la clasificación OCDE (ciencias naturales; ingeniería y tecnología; ciencias médicas y de la salud; ciencias agrícolas y veterinarias; ciencias sociales; humanidades y artes) más "Cualquier área", para los programas abiertos a todas las disciplinas.

#### Scenario: Valores posibles
- **WHEN** se consulta el área de una convocatoria
- **THEN** es una lista vacía (sin clasificar), una o dos de las seis áreas OCDE, o solo "Cualquier área"

#### Scenario: "Cualquier área" no se combina
- **WHEN** una convocatoria tiene "Cualquier área"
- **THEN** no tiene ninguna otra área

### Requirement: Clasificación automática de convocatorias externas
El sistema SHALL asignar automáticamente el área a cada convocatoria externa visible, fuera de la petición del usuario, a partir de su título y su institución. SHALL guardar la confianza y la versión del modelo que la asignó. Las convocatorias nativas (voluntariados) no se clasifican.

#### Scenario: Convocatoria nueva
- **WHEN** la ingesta publica una convocatoria externa nueva
- **THEN** el sistema le asigna un área sin intervención manual, a más tardar en la siguiente ejecución del job de clasificación

#### Scenario: Convocatorias ya publicadas antes del cambio
- **WHEN** se despliega este cambio con convocatorias externas ya publicadas y sin área
- **THEN** el sistema las clasifica sin intervención manual

#### Scenario: Convocatoria nativa
- **WHEN** existe un voluntariado publicado por una organización
- **THEN** el sistema no le asigna área académica

### Requirement: Sin clasificar cuando el modelo no está seguro
El sistema SHALL dejar la convocatoria sin área cuando ninguna área alcanza el umbral de confianza, en lugar de asignar una dudosa.

#### Scenario: Confianza baja
- **WHEN** ninguna área alcanza el umbral de confianza para una convocatoria
- **THEN** la convocatoria queda sin área y entra en la cola de revisión del administrador

### Requirement: Reclasificación cuando cambia el modelo o el título
El sistema SHALL volver a clasificar una convocatoria clasificada por el modelo cuando cambia la versión del modelo o su título, y SHALL no reescribirla cuando nada cambió.

#### Scenario: Nueva versión del modelo
- **WHEN** se despliega una nueva versión del modelo
- **THEN** las convocatorias clasificadas por la versión anterior se vuelven a clasificar con la nueva

#### Scenario: Sin cambios
- **WHEN** el job corre de nuevo sin cambios en el modelo ni en los títulos
- **THEN** no modifica ninguna convocatoria

### Requirement: Una falla del clasificador no afecta al catálogo
El sistema SHALL seguir publicando, buscando y mostrando las convocatorias aunque el clasificador falle; una falla SHALL registrarse y reintentarse en la siguiente ejecución.

#### Scenario: Modelo no disponible
- **WHEN** el modelo no se puede cargar o falla al clasificar
- **THEN** las convocatorias conservan el área que tenían (o quedan sin área), la búsqueda responde sin error y la falla queda en el log

### Requirement: Cola de revisión del administrador
El sistema SHALL ofrecer al administrador la lista paginada de convocatorias externas visibles clasificadas por el modelo que quedaron sin área o con confianza menor al umbral de revisión, de la menor confianza a la mayor, con el área sugerida.

#### Scenario: Ver la cola
- **WHEN** el administrador pide la cola de revisión
- **THEN** recibe esas convocatorias con su título, institución, área sugerida y confianza

#### Scenario: Sin permiso
- **WHEN** un voluntario o un gestor pide la cola de revisión
- **THEN** el sistema responde 403 con el código `FORBIDDEN`

### Requirement: Corrección manual del área
El sistema SHALL permitir al administrador fijar el área de una convocatoria externa. Un área fijada a mano SHALL conservarse aunque el job vuelva a correr, cambie el modelo o la ingesta actualice la convocatoria.

#### Scenario: Corregir el área
- **WHEN** el administrador fija el área de una convocatoria a "Ciencias sociales"
- **THEN** la convocatoria tiene esa área, marcada como manual, y sale de la cola de revisión

#### Scenario: El job respeta la corrección
- **WHEN** el job de clasificación o la ingesta diaria corren después de una corrección manual
- **THEN** el área corregida no cambia

#### Scenario: Área inválida
- **WHEN** el administrador envía un área que no existe, más de dos áreas o "Cualquier área" junto con otra
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` y no cambia nada

#### Scenario: Convocatoria nativa
- **WHEN** el administrador intenta fijar el área de un voluntariado
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR`

### Requirement: Calidad mínima del clasificador
El sistema SHALL contar con un conjunto de convocatorias reales etiquetadas a mano, separado del usado para entrenar, y SHALL fallar el CI cuando el F1 macro del modelo sobre ese conjunto baja del umbral registrado.

#### Scenario: Regresión del modelo
- **WHEN** un cambio en el modelo o en sus datos baja el F1 macro por debajo del umbral
- **THEN** el CI falla

#### Scenario: Comparación con la línea base
- **WHEN** se ejecuta la evaluación
- **THEN** reporta el F1 macro y micro y el F1 por área del modelo y de una línea base de palabras clave sobre el mismo conjunto

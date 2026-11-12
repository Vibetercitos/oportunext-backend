# convocatorias/publicacion Specification

## Purpose
Permitir que un gestor de organización piloto prepare y publique convocatorias de voluntariado con su ubicación e imágenes, y sostener su ciclo de vida: borrador, publicada, cerrada por vencimiento y dada de baja.

## Requirements

### Requirement: Guardar una convocatoria como borrador
El sistema SHALL permitir que un gestor cree una convocatoria y la guarde como borrador aunque falten datos, y SHALL mantenerla fuera de la vista de los voluntarios hasta que se publique.

#### Scenario: Guardar un borrador incompleto
- **WHEN** un gestor guarda una convocatoria que solo tiene título
- **THEN** el sistema responde 201 con la convocatoria en estado `draft`, asociada a la organización del gestor

#### Scenario: Borrador fuera de la vista de los voluntarios
- **WHEN** existe una convocatoria en estado `draft`
- **THEN** no aparece en la búsqueda, el mapa ni "cerca de mí", y su detalle público no la devuelve

### Requirement: Publicar una convocatoria
El sistema SHALL publicar una convocatoria solo si tiene título, descripción, requisitos, categoría, al menos una habilidad deseada, modalidad, horario, al menos una franja horaria (mañanas, tardes o noches entre semana, o fines de semana), fecha de inicio, fecha de cierre, cupos y, si no es virtual, ubicación. Al publicarla, SHALL quedar visible al instante, sin aprobación previa.

#### Scenario: Publicación exitosa
- **WHEN** un gestor publica una convocatoria con todos los datos obligatorios
- **THEN** el sistema responde 200 con la convocatoria en estado `published`, registra la fecha de publicación y queda visible de inmediato

#### Scenario: Datos obligatorios incompletos
- **WHEN** un gestor intenta publicar una convocatoria a la que le falta algún dato obligatorio
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` y la lista de campos que faltan, y la convocatoria sigue sin publicarse

#### Scenario: Fechas o cupos inválidos
- **WHEN** la fecha de cierre es anterior a la de inicio o ya pasó, o los cupos no son un número mayor que cero
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` e indica el campo

#### Scenario: Sin franja horaria
- **WHEN** un gestor intenta publicar una convocatoria sin ninguna franja horaria
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` e indica el campo `timeSlots`

### Requirement: Categoría y habilidades deseadas
El sistema SHALL clasificar cada convocatoria en una de estas categorías: educación, medio ambiente, salud, cultura, animales y alimentación; y SHALL guardar las habilidades que la organización busca en el voluntario.

#### Scenario: Categoría fuera de la lista
- **WHEN** un gestor envía una categoría que no está en la lista
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR`

### Requirement: Ubicación de las convocatorias presenciales o híbridas
El sistema SHALL exigir para una convocatoria presencial o híbrida el distrito (elegido de la división territorial del INEI), la dirección y las coordenadas, y SHALL aceptar coordenadas ajustadas a mano por el gestor siempre que estén dentro del Perú. Una convocatoria virtual no tiene ubicación.

#### Scenario: Convocatoria virtual sin ubicación
- **WHEN** el gestor marca la convocatoria como virtual
- **THEN** el sistema no exige ni guarda distrito, dirección ni coordenadas

#### Scenario: Coordenadas fuera del Perú
- **WHEN** el gestor envía coordenadas que no están dentro del territorio peruano
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR`

#### Scenario: Distrito inexistente
- **WHEN** el gestor envía un código de distrito que no existe
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR`

### Requirement: Geocodificar una dirección a pedido
El sistema SHALL convertir en coordenadas la dirección y el distrito que el gestor envía cuando lo pide explícitamente, y SHALL devolver una ubicación vacía, sin error, cuando no encuentra la dirección, para que el gestor ubique el marcador a mano.

#### Scenario: Dirección encontrada
- **WHEN** el gestor pide ubicar una dirección existente de un distrito
- **THEN** el sistema responde 200 con sus coordenadas

#### Scenario: Dirección no encontrada
- **WHEN** el gestor pide ubicar una dirección que el servicio de mapas no reconoce
- **THEN** el sistema responde 200 con la ubicación vacía, y el gestor puede publicar ubicando el marcador a mano

#### Scenario: Demasiadas consultas
- **WHEN** un gestor supera el límite de consultas de geocodificación
- **THEN** el sistema responde 429 con el código `TOO_MANY_REQUESTS` y el encabezado `Retry-After`

### Requirement: Imágenes de la convocatoria
El sistema SHALL permitir agregar a una convocatoria una imagen principal y hasta 6 imágenes de galería, en formato JPG, PNG o WebP de hasta 5 MB cada una, y quitar cualquiera de ellas. Las imágenes son opcionales para publicar.

#### Scenario: Agregar la imagen principal
- **WHEN** el gestor sube una imagen válida y confirma la subida
- **THEN** el sistema la guarda como imagen principal y responde 200 con la convocatoria y la URL de la imagen

#### Scenario: Imagen no permitida
- **WHEN** el gestor confirma una imagen de otro formato, de más de 5 MB o que no está en la carpeta de su convocatoria
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR`, descarta la imagen y la convocatoria no cambia

#### Scenario: Galería llena
- **WHEN** el gestor intenta agregar una séptima imagen de galería
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR`

### Requirement: Una convocatoria pertenece a la organización del gestor que la crea
El sistema SHALL asociar cada convocatoria a la organización del gestor que la creó, y SHALL permitir que solo los gestores de esa organización la editen, publiquen o cambien sus imágenes.

#### Scenario: Gestor edita su propia convocatoria
- **WHEN** un gestor edita una convocatoria de su organización en estado `draft` o `published`
- **THEN** el sistema guarda los cambios y responde 200

#### Scenario: Gestor intenta editar una convocatoria de otra organización
- **WHEN** un gestor intenta editar, publicar o cambiar las imágenes de una convocatoria de otra organización
- **THEN** el sistema responde 403 con el código `FORBIDDEN`

#### Scenario: Convocatoria inexistente
- **WHEN** un gestor pide editar una convocatoria que no existe
- **THEN** el sistema responde 404 con el código `NOT_FOUND`

#### Scenario: Convocatoria cerrada o dada de baja
- **WHEN** un gestor intenta editar una convocatoria cerrada por vencimiento o dada de baja
- **THEN** el sistema responde 409 con el código `OPPORTUNITY_NOT_EDITABLE`

### Requirement: Mis convocatorias
El sistema SHALL permitir que un gestor liste, paginadas, las convocatorias de su organización en todos sus estados, con el motivo de la baja cuando la convocatoria fue dada de baja.

#### Scenario: Ver mis convocatorias
- **WHEN** un gestor pide sus convocatorias
- **THEN** el sistema devuelve las de su organización, de la más reciente a la más antigua, con su estado, y nunca las de otra organización

### Requirement: Cierre automático por vencimiento
El sistema SHALL considerar cerrada una convocatoria publicada una vez pasada su fecha de cierre, sin que el gestor tenga que cerrarla, y SHALL dejar de incluirla en la búsqueda, el mapa y "cerca de mí".

#### Scenario: Convocatoria vencida
- **WHEN** la fecha de cierre de una convocatoria publicada ya pasó
- **THEN** el sistema la muestra en estado `closed` y deja de incluirla en los resultados de búsqueda, mapa y "cerca de mí"

### Requirement: Baja de una convocatoria
El sistema SHALL permitir dar de baja una convocatoria publicada mediante su puerto público, registrando el motivo, el origen (denuncia confirmada o decisión del administrador) y la fecha, y SHALL dejarla fuera de la búsqueda, el mapa y "cerca de mí". El gestor ve el motivo.

#### Scenario: Convocatoria dada de baja
- **WHEN** una convocatoria publicada pasa a estado `removed`, por cualquiera de los dos orígenes
- **THEN** el sistema deja de mostrarla en búsqueda, mapa y "cerca de mí", y el gestor ve el motivo en "mis convocatorias"

#### Scenario: Baja de una convocatoria que no está publicada
- **WHEN** se pide dar de baja una convocatoria en estado `draft`, `closed` o `removed`
- **THEN** el sistema rechaza la baja con el código `OPPORTUNITY_NOT_EDITABLE`

### Requirement: Listado de convocatorias para el administrador
El sistema SHALL permitir que el administrador liste, paginadas y filtrables por estado, todas las convocatorias de todas las organizaciones, con el nombre de su organización. Solo el rol `admin` puede hacerlo.

#### Scenario: Listar todas las convocatorias
- **WHEN** el administrador pide el listado, con o sin filtro de estado
- **THEN** el sistema devuelve las convocatorias de esa página con su organización, estado y fechas, y el total

#### Scenario: Acceso de otro rol
- **WHEN** un voluntario o un gestor pide el listado de administración
- **THEN** el sistema responde 403 con el código `FORBIDDEN`

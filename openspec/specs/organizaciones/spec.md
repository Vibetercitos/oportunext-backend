# organizaciones Specification

## Purpose

Gestionar las organizaciones piloto de oXtunity: su alta junto con la cuenta de su gestor, y su activación y desactivación por el administrador.

## Requirements

### Requirement: Alta de una organización piloto con su gestor
El sistema SHALL permitir que el administrador dé de alta una organización piloto, con su nombre y los nombres, apellidos y correo de su gestor, junto con la cuenta de ese gestor, en una sola operación. La organización queda activa y el gestor recibe el enlace para definir su primera contraseña.

#### Scenario: Alta exitosa
- **WHEN** el administrador envía el nombre de la organización y los nombres, apellidos y correo de su gestor
- **THEN** el sistema crea la organización activa y la cuenta del gestor sin contraseña y con sus nombres, le envía el enlace para definirla y responde 201 con la organización y su gestor, incluido su nombre

#### Scenario: Alta sin nombres del gestor
- **WHEN** el administrador envía el alta sin los nombres o sin los apellidos del gestor
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` y no crea la organización ni la cuenta

#### Scenario: Correo del gestor ya registrado
- **WHEN** el correo del gestor ya pertenece a otra cuenta
- **THEN** el sistema responde 409 con el código `EMAIL_ALREADY_REGISTERED` y no crea la organización ni la cuenta

### Requirement: Listado de organizaciones
El sistema SHALL permitir que el administrador liste, paginadas, las organizaciones con su estado y el correo de sus gestores.

#### Scenario: Listar organizaciones
- **WHEN** el administrador pide una página de la lista de organizaciones
- **THEN** el sistema devuelve las organizaciones de esa página con su estado y sus gestores, y el total de organizaciones

### Requirement: Activación y desactivación de una organización
El sistema SHALL permitir que el administrador active o desactive una organización. Al desactivarla, el sistema revoca las sesiones de sus gestores y les impide iniciar o renovar sesión mientras siga desactivada.

#### Scenario: Desactivar una organización con un gestor conectado
- **WHEN** el administrador desactiva una organización cuyo gestor tiene una sesión abierta
- **THEN** ese gestor ya no puede renovar su sesión ni volver a iniciarla

#### Scenario: Reactivar una organización
- **WHEN** el administrador reactiva una organización desactivada
- **THEN** sus gestores pueden volver a iniciar sesión

#### Scenario: Organización inexistente
- **WHEN** el administrador intenta activar o desactivar una organización que no existe
- **THEN** el sistema responde 404 con el código `NOT_FOUND`

### Requirement: Operaciones de organizaciones restringidas al administrador
El sistema SHALL permitir el alta, el listado, la activación y la desactivación de organizaciones solo al rol `admin`.

#### Scenario: Acceso de otro rol
- **WHEN** un voluntario o un gestor intenta dar de alta, listar, activar o desactivar organizaciones
- **THEN** el sistema responde 403 con el código `FORBIDDEN`

### Requirement: Editar el perfil de la organización
El sistema SHALL permitir que un gestor edite el perfil de su propia organización: descripción, rubro/categoría, ubicación (departamento, provincia, distrito), logo, galería de imágenes y redes sociales. Todos los campos del perfil SHALL ser opcionales y SHALL NOT bloquear la publicación de convocatorias.

#### Scenario: Guardar el perfil
- **WHEN** un gestor envía cualquier combinación de descripción, rubro, ubicación, redes sociales
- **THEN** el sistema guarda los cambios en la organización del gestor

#### Scenario: Gestor intenta editar otra organización
- **WHEN** un gestor intenta editar el perfil de una organización que no es la suya
- **THEN** el sistema deniega el acceso

#### Scenario: Publicar convocatoria sin perfil completo
- **WHEN** un gestor cuya organización no tiene descripción, rubro, ubicación, logo, galería ni redes publica una convocatoria
- **THEN** el sistema la publica igual, sin exigir el perfil de la organización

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

### Requirement: Subir logo y galería de imágenes
El sistema SHALL permitir que el gestor suba un logo (una imagen vigente, reemplazable) y varias imágenes de galería para su organización, mediante una autorización de subida emitida por el backend, con el mismo patrón de validación de tipo y tamaño que `perfiles`.

El sistema SHALL entregar el logo y la galería como imágenes públicas y optimizadas, porque cualquier usuario autenticado puede ver el perfil de una organización.

#### Scenario: Subir logo
- **WHEN** el gestor solicita una autorización de subida para una imagen válida, la sube y confirma la key
- **THEN** el sistema verifica que el archivo exista y lo guarda como logo vigente, dejando de referenciar el anterior

#### Scenario: Agregar imagen a la galería
- **WHEN** el gestor confirma una nueva imagen de galería válida
- **THEN** el sistema la agrega a la galería de la organización

#### Scenario: Formato no soportado
- **WHEN** el gestor intenta subir un archivo que no es una imagen soportada
- **THEN** el sistema rechaza la subida

#### Scenario: Imagen subida que no cumple
- **WHEN** el gestor confirma una imagen que supera el tamaño máximo, no tiene un formato permitido o no está en la carpeta de su organización
- **THEN** el sistema rechaza la confirmación sin cambiar el logo ni la galería

### Requirement: Ver el perfil de una organización
El sistema SHALL permitir que cualquier usuario autenticado vea el perfil de una organización: nombre, descripción, rubro, ubicación, logo, galería, redes sociales (los que el gestor haya completado) y la lista de sus convocatorias publicadas.

#### Scenario: Ver un perfil completo
- **WHEN** un voluntario pide el perfil de una organización que completó su descripción, rubro, ubicación, logo, galería y redes
- **THEN** el sistema devuelve todos esos campos junto con sus convocatorias publicadas

#### Scenario: Ver un perfil sin completar
- **WHEN** un voluntario pide el perfil de una organización que no completó ningún campo del perfil
- **THEN** el sistema devuelve el nombre y la lista de sus convocatorias publicadas, con el resto de los campos vacíos

### Requirement: Resumen administrativo de una organización
El sistema SHALL permitir que el administrador consulte la ubicación, los conteos de convocatorias y postulaciones recibidas, y las convocatorias recientes de una organización.

#### Scenario: Organización existente
- **WHEN** el administrador consulta `GET /admin/organizations/:id/overview`
- **THEN** el sistema devuelve datos reales de la organización y sus conteos, sin modificar registros

#### Scenario: Organización inexistente
- **WHEN** el identificador no corresponde a una organización
- **THEN** el sistema responde 404

#### Scenario: Otro rol
- **WHEN** un voluntario o gestor consulta el resumen administrativo
- **THEN** el sistema responde 403

### Requirement: Contexto visual del listado administrativo de organizaciones
El sistema SHALL incluir ubicación y cantidad de convocatorias por organización en la página solicitada, manteniendo nombre, estado, gestores y paginación. Los gestores SHALL incluir nombre cuando exista perfil y estado de activación de cuenta o contraseña pendiente, sin revelar la contraseña.

#### Scenario: Organización con convocatorias
- **WHEN** un administrador consulta una página de organizaciones
- **THEN** cada fila incluye su ubicación registrada y el total real de sus convocatorias

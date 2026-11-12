# Spec Delta

## ADDED Requirements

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
El sistema SHALL validar el rubro contra el mismo catálogo de categorías que usan los intereses del perfil de voluntario (educación, medio ambiente, salud, cultura, alimentación).

#### Scenario: Rubro válido
- **WHEN** un gestor envía un rubro dentro del catálogo
- **THEN** el sistema lo guarda

#### Scenario: Rubro fuera de catálogo
- **WHEN** un gestor envía un rubro que no está en el catálogo
- **THEN** el sistema rechaza la actualización sin persistir cambios parciales

### Requirement: Subir logo y galería de imágenes
El sistema SHALL permitir que el gestor suba un logo (una imagen vigente, reemplazable) y varias imágenes de galería para su organización, mediante una URL prefirmada de subida, con el mismo patrón de validación de tipo y tamaño que `perfiles`.

#### Scenario: Subir logo
- **WHEN** el gestor solicita una URL de subida para una imagen válida, la sube y confirma la key
- **THEN** el sistema verifica que el objeto exista y lo guarda como logo vigente, dejando de referenciar el anterior

#### Scenario: Agregar imagen a la galería
- **WHEN** el gestor confirma una nueva imagen de galería válida
- **THEN** el sistema la agrega a la galería de la organización

#### Scenario: Formato no soportado
- **WHEN** el gestor intenta subir un archivo que no es una imagen soportada
- **THEN** el sistema rechaza la subida

### Requirement: Ver el perfil de una organización
El sistema SHALL permitir que cualquier usuario autenticado vea el perfil de una organización: nombre, descripción, rubro, ubicación, logo, galería, redes sociales (los que el gestor haya completado) y la lista de sus convocatorias publicadas.

#### Scenario: Ver un perfil completo
- **WHEN** un voluntario pide el perfil de una organización que completó su descripción, rubro, ubicación, logo, galería y redes
- **THEN** el sistema devuelve todos esos campos junto con sus convocatorias publicadas

#### Scenario: Ver un perfil sin completar
- **WHEN** un voluntario pide el perfil de una organización que no completó ningún campo del perfil
- **THEN** el sistema devuelve el nombre y la lista de sus convocatorias publicadas, con el resto de los campos vacíos

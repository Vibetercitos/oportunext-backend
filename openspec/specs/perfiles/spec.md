# perfiles Specification

## Purpose

Guardar y mantener el perfil privado del voluntario como postulante, incluyendo datos personales básicos, ubicación aproximada, habilidades, intereses, experiencia, bio, disponibilidad, CV e imágenes.

## Requirements

### Requirement: Crear y editar perfil de postulante
El sistema SHALL permitir que un usuario con rol `voluntario` cree y edite su perfil con nombres, apellidos, documento de identidad, fecha de nacimiento, ubicación, foto de perfil, foto de banner, galería de fotos, habilidades, intereses, experiencia, bio, disponibilidad y CV.

El sistema SHALL requerir como mínimos duros para guardar el perfil: nombres, apellidos, tipo de documento y número de documento.

#### Scenario: Guardar perfil con mínimos duros
- **WHEN** un voluntario envía nombres, apellidos, tipo de documento y número de documento válidos
- **THEN** el sistema guarda el perfil asociado a su cuenta

#### Scenario: Guardar perfil sin mínimos duros
- **WHEN** un voluntario intenta guardar el perfil sin nombres, apellidos, tipo de documento o número de documento
- **THEN** el sistema rechaza la operación

#### Scenario: Editar un campo del perfil
- **WHEN** el voluntario actualiza un dato ya guardado de su perfil
- **THEN** el sistema guarda el nuevo valor y lo refleja de inmediato

### Requirement: Calcular completitud del perfil
El sistema SHALL considerar completo el perfil cuando tiene todos los campos llenos excepto foto de perfil, foto de banner, galería de fotos y CV.

El sistema SHALL calcular `isComplete` al leer el perfil y SHALL devolver `missingFields` con los campos necesarios faltantes.

#### Scenario: Perfil completo
- **WHEN** el voluntario tiene nombres, apellidos, documento, fecha de nacimiento, ubicación, habilidades, intereses, experiencia, bio y disponibilidad
- **THEN** el sistema devuelve `isComplete = true` y `missingFields = []`

#### Scenario: Perfil incompleto
- **WHEN** al voluntario le falta cualquier campo requerido para completitud
- **THEN** el sistema devuelve `isComplete = false` e informa los campos faltantes en `missingFields`

#### Scenario: Foto de perfil no afecta completitud
- **WHEN** el voluntario tiene todos los campos requeridos para completitud pero no tiene foto de perfil
- **THEN** el sistema devuelve `isComplete = true` y `missingFields` no incluye la foto de perfil

#### Scenario: Banner y galería no afectan completitud
- **WHEN** el voluntario tiene todos los campos requeridos para completitud pero no tiene banner ni galería
- **THEN** el sistema devuelve `isComplete = true`

### Requirement: Habilidades, intereses y disponibilidad
El sistema SHALL permitir que el voluntario guarde habilidades sugeridas por catálogo y habilidades de texto libre, intereses desde tags/categorías definidas, y disponibilidad desde un catálogo de opciones.

#### Scenario: Guardar habilidades mixtas
- **WHEN** el voluntario envía habilidades de catálogo y habilidades de texto libre válidas
- **THEN** el sistema las guarda preservando su origen

#### Scenario: Guardar intereses definidos
- **WHEN** el voluntario envía intereses dentro de las categorías definidas
- **THEN** el sistema los guarda asociados a su perfil

#### Scenario: Disponibilidad inválida
- **WHEN** el voluntario envía una disponibilidad fuera del catálogo
- **THEN** el sistema rechaza la actualización sin persistir cambios parciales

### Requirement: Ubicación aproximada
El sistema SHALL permitir guardar ubicación aproximada por departamento, provincia y distrito, sin exigir dirección exacta.

#### Scenario: Guardar ubicación aproximada
- **WHEN** el voluntario envía departamento, provincia y distrito
- **THEN** el sistema guarda la ubicación aproximada normalizada

### Requirement: Subir y reemplazar CV
El sistema SHALL permitir que el voluntario suba un CV opcional en formato PDF, lo reemplace y mantenga solo el vigente.

#### Scenario: Subir CV
- **WHEN** el voluntario solicita una URL de subida para un PDF válido, sube el archivo y confirma la key generada por el backend
- **THEN** el sistema verifica que el objeto exista en almacenamiento y lo guarda como CV vigente asociado a su perfil

#### Scenario: Reemplazar CV
- **WHEN** el voluntario confirma una nueva subida de CV válida
- **THEN** el sistema guarda la nueva key como CV vigente y deja de exponer el CV anterior

#### Scenario: Formato no soportado
- **WHEN** el voluntario intenta subir un archivo que no es PDF
- **THEN** el sistema rechaza la subida

### Requirement: Subir y gestionar imágenes del perfil
El sistema SHALL permitir que el voluntario suba y reemplace foto de perfil, foto de banner y galería de fotos.

#### Scenario: Subir foto de perfil
- **WHEN** el voluntario confirma una imagen válida como foto de perfil
- **THEN** el sistema la guarda como foto de perfil vigente

#### Scenario: Gestionar galería
- **WHEN** el voluntario agrega o elimina fotos de su galería
- **THEN** el sistema actualiza la galería sin afectar la completitud del perfil

### Requirement: Privacidad del perfil y CV
El sistema SHALL mantener privado el perfil del voluntario y su CV, salvo para accesos explícitamente autorizados.

#### Scenario: Gestor ve postulante autorizado
- **WHEN** un gestor revisa una postulación de una convocatoria de su organización
- **THEN** el sistema permite ver el perfil del postulante y descargar su CV vigente si existe

#### Scenario: Gestor no ve número de documento
- **WHEN** un gestor autorizado consulta el perfil de un postulante
- **THEN** el sistema oculta el número de documento

#### Scenario: Gestor sin postulación relacionada
- **WHEN** un gestor intenta acceder al perfil o CV de un voluntario que no postuló a una convocatoria de su organización
- **THEN** el sistema deniega el acceso

#### Scenario: Administrador ve perfil
- **WHEN** un administrador consulta un perfil por soporte o auditoría
- **THEN** el sistema permite ver el perfil completo

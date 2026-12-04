# perfiles Specification

## Purpose

Guardar y mantener el perfil privado del voluntario como postulante, incluyendo datos personales básicos, ubicación aproximada, habilidades, intereses, experiencia, bio, disponibilidad, CV e imágenes.

## Requirements

### Requirement: Crear y editar perfil de postulante
El sistema SHALL permitir que un usuario con rol `voluntario` cree y edite su perfil con documento de identidad, fecha de nacimiento, ubicación, foto de perfil, foto de banner, galería de fotos, habilidades, intereses, experiencia, bio, disponibilidad y CV. Los nombres y apellidos son datos de la cuenta: el perfil los muestra tal como están en la cuenta.

El sistema SHALL requerir como mínimos duros para guardar el perfil: tipo de documento y número de documento.

#### Scenario: Guardar perfil con mínimos duros
- **WHEN** un voluntario envía tipo de documento y número de documento válidos
- **THEN** el sistema guarda el perfil asociado a su cuenta y lo devuelve con los nombres y apellidos de la cuenta

#### Scenario: Guardar perfil sin mínimos duros
- **WHEN** un voluntario intenta guardar el perfil sin tipo de documento o número de documento
- **THEN** el sistema rechaza la operación

#### Scenario: Nombres enviados con el perfil
- **WHEN** un voluntario guarda el perfil enviando también nombres y apellidos válidos
- **THEN** el sistema actualiza los nombres y apellidos de su cuenta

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
El sistema SHALL permitir que el voluntario guarde habilidades sugeridas por catálogo y habilidades de texto libre, intereses tomados del catálogo único de causas (educación, medio ambiente, salud, cultura, animales y alimentación), el mismo que usan las convocatorias y las organizaciones, y disponibilidad desde un catálogo de opciones.

#### Scenario: Guardar habilidades mixtas
- **WHEN** el voluntario envía habilidades de catálogo y habilidades de texto libre válidas
- **THEN** el sistema las guarda preservando su origen

#### Scenario: Guardar intereses definidos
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

### Requirement: Ubicación aproximada
El sistema SHALL permitir guardar ubicación aproximada por departamento, provincia y distrito, sin exigir dirección exacta.

#### Scenario: Guardar ubicación aproximada
- **WHEN** el voluntario envía departamento, provincia y distrito
- **THEN** el sistema guarda la ubicación aproximada normalizada

### Requirement: Subir y reemplazar CV
El sistema SHALL permitir que el voluntario suba un CV opcional en formato PDF, lo reemplace y mantenga solo el vigente.

El sistema SHALL autorizar cada subida con una firma o URL emitida por el backend para una key fija, de modo que el navegador suba el archivo directamente al almacenamiento sin pasar por la API.

#### Scenario: Subir CV
- **WHEN** el voluntario solicita una autorización de subida para un PDF válido, sube el archivo y confirma la key generada por el backend
- **THEN** el sistema verifica que el archivo exista en almacenamiento y lo guarda como CV vigente asociado a su perfil

#### Scenario: Reemplazar CV
- **WHEN** el voluntario confirma una nueva subida de CV válida
- **THEN** el sistema guarda la nueva key como CV vigente y deja de exponer el CV anterior

#### Scenario: Formato no soportado
- **WHEN** el voluntario intenta subir un archivo que no es PDF
- **THEN** el sistema rechaza la subida

#### Scenario: Archivo subido que no cumple
- **WHEN** el voluntario confirma una key cuyo archivo supera el tamaño máximo o no tiene el formato permitido
- **THEN** el sistema borra el archivo del almacenamiento y rechaza la confirmación sin cambiar el CV vigente

#### Scenario: Key de otro usuario
- **WHEN** el voluntario confirma una key que no está en su carpeta de CV
- **THEN** el sistema rechaza la confirmación sin consultar el almacenamiento

### Requirement: Subir y gestionar imágenes del perfil
El sistema SHALL permitir que el voluntario suba y reemplace foto de perfil, foto de banner y galería de fotos.

El sistema SHALL guardar estas imágenes como privadas y SHALL entregarlas solo mediante URLs emitidas por la API.

#### Scenario: Subir foto de perfil
- **WHEN** el voluntario confirma una imagen válida como foto de perfil
- **THEN** el sistema la guarda como foto de perfil vigente

#### Scenario: Gestionar galería
- **WHEN** el voluntario agrega o elimina fotos de su galería
- **THEN** el sistema actualiza la galería sin afectar la completitud del perfil

#### Scenario: Imagen subida que no cumple
- **WHEN** el voluntario confirma una imagen que supera el tamaño máximo o no tiene un formato permitido (JPG, PNG o WebP)
- **THEN** el sistema borra la imagen del almacenamiento y rechaza la confirmación

#### Scenario: Almacenamiento sin configurar
- **WHEN** el voluntario solicita una autorización de subida y el almacenamiento no tiene credenciales configuradas
- **THEN** el sistema responde que el servicio no está disponible, sin emitir ninguna autorización

### Requirement: Privacidad del perfil y CV
El sistema SHALL mantener privado el perfil del voluntario y su CV, salvo para accesos explícitamente autorizados.

#### Scenario: Gestor ve postulante autorizado
- **WHEN** un gestor revisa una postulación de una convocatoria de su organización
- **THEN** el sistema permite ver el perfil del postulante y descargar su CV vigente si existe

#### Scenario: Enlace del CV con vencimiento
- **WHEN** el sistema entrega el CV a un usuario autorizado
- **THEN** entrega un enlace de descarga firmado que vence a los 5 minutos

#### Scenario: Gestor no ve número de documento
- **WHEN** un gestor autorizado consulta el perfil de un postulante
- **THEN** el sistema oculta el número de documento

#### Scenario: Gestor sin postulación relacionada
- **WHEN** un gestor intenta acceder al perfil o CV de un voluntario que no postuló a una convocatoria de su organización
- **THEN** el sistema deniega el acceso

#### Scenario: Administrador ve perfil
- **WHEN** un administrador consulta un perfil por soporte o auditoría
- **THEN** el sistema permite ver el perfil completo

### Requirement: Almacenamiento real en producción
El sistema SHALL guardar los archivos de perfiles y organizaciones en un almacenamiento real en producción, y SHALL NOT arrancar en producción con el almacenamiento falso en memoria.

#### Scenario: Producción sin driver configurado
- **WHEN** el sistema arranca en producción sin un driver de almacenamiento definido
- **THEN** usa Cloudinary

#### Scenario: Producción con almacenamiento en memoria
- **WHEN** el sistema arranca en producción con el driver de almacenamiento en memoria
- **THEN** la validación del entorno falla y el sistema no arranca

#### Scenario: Desarrollo y pruebas
- **WHEN** el sistema arranca fuera de producción sin un driver de almacenamiento definido
- **THEN** usa el almacenamiento en memoria

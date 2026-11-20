# Spec Delta

## MODIFIED Requirements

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

## ADDED Requirements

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

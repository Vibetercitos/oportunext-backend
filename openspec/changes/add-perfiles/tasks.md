# Tasks

## 1. Dominio y puertos

- [ ] 1.1 Crear entidad de dominio `Perfil` (sin decoradores de NestJS/TypeORM) con cálculo de `isComplete` y `missingFields`
- [ ] 1.2 Definir value objects/enums para documento, habilidad, disponibilidad, imagen de perfil y campos faltantes
- [ ] 1.3 Definir `PerfilRepositoryPort`
- [ ] 1.4 Definir puertos de almacenamiento para CV e imágenes (generar URL prefirmada, verificar objeto, emitir URL de lectura/descarga)

## 2. Casos de uso (con tests de dominio)

- [ ] 2.1 Guardar/editar perfil con mínimos duros (`firstName`, `lastName`, `documentType`, `documentNumber`)
- [ ] 2.2 Validar y normalizar strings, documento, fecha de nacimiento, ubicación, habilidades, intereses, bio, experiencia y disponibilidad
- [ ] 2.3 Obtener perfil con `isComplete` y `missingFields`
- [ ] 2.4 Generar URL y confirmar CV subido, incluyendo formato no soportado, tamaño inválido y key ajena/inexistente
- [ ] 2.5 Generar URL y confirmar imágenes de perfil/banner/galería, incluyendo formato no soportado, tamaño inválido y límite de galería
- [ ] 2.6 Construir vista de gestor ocultando `documentNumber`
- [ ] 2.7 Construir vista de administrador con perfil completo

## 3. Persistencia (TypeORM)

- [ ] 3.1 Entidad TypeORM `PerfilOrmEntity` con relación 1:1 a `UserOrmEntity`
- [ ] 3.2 Persistir datos personales, ubicación, habilidades, intereses, experiencia, bio, disponibilidad, `cvKey`, `profilePhotoKey`, `bannerPhotoKey` y `galleryPhotoKeys`
- [ ] 3.3 Migración TypeORM para tabla `perfiles` y verificación con `migration:run` + `migration:revert`

## 4. Adaptadores de salida

- [ ] 4.1 `S3CvStorageAdapter` para PDF vigente
- [ ] 4.2 `S3ProfileImageStorageAdapter` para foto de perfil, banner y galería

## 5. Adaptadores de entrada (HTTP)

- [ ] 5.1 `PerfilController`: `GET /perfil`, `PUT /perfil`
- [ ] 5.2 Endpoints de CV: `POST /perfil/cv/upload-url`, `POST /perfil/cv/confirmar`
- [ ] 5.3 Endpoints de imágenes: `POST /perfil/imagenes/upload-url`, `POST /perfil/imagenes/confirmar`, `DELETE /perfil/imagenes/{imageId}`
- [ ] 5.4 DTOs HTTP con contratos explícitos y respuestas que incluyan `hasCv`, URLs de imágenes permitidas, `isComplete` y `missingFields`

## 6. Integración con otras capabilities

- [ ] 6.1 Exponer puerto/servicio interno para que `postulaciones` consulte perfil de postulante autorizado
- [ ] 6.2 Asegurar que la vista de gestor no incluya `documentNumber`
- [ ] 6.3 Asegurar que la vista de administrador incluya perfil completo

## 7. Verificación de extremo a extremo

- [ ] 7.1 Test e2e: guardar perfil con mínimos duros
- [ ] 7.2 Test e2e: perfil completo devuelve `isComplete = true`
- [ ] 7.3 Test e2e: perfil incompleto devuelve `isComplete = false` y `missingFields`
- [ ] 7.4 Test e2e: subir/reemplazar CV y reflejar solo el vigente
- [ ] 7.5 Test e2e: gestor autorizado ve perfil sin número de documento

## Workflow follow-up

- Archivar el change una vez revisado e implementado.

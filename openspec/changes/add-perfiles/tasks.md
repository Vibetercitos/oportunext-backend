# Tasks

## 1. Dominio y puertos

- [ ] 1.1 Crear entidad de dominio `Perfil` (sin decoradores de NestJS/TypeORM) con el cálculo de `isComplete` como método/getter, y verificar que compila sin importar nada de `@nestjs/*` ni `typeorm`
- [ ] 1.2 Definir los puertos `PerfilRepositoryPort` y `CvStoragePort` (generar URL prefirmada, verificar que el objeto existe) como interfaces de dominio

## 2. Casos de uso (con tests de dominio)

- [ ] 2.1 Caso de uso "Guardar/editar perfil" y verificar con tests unitarios los escenarios "guardar datos del perfil" y "editar un dato guardado"
- [ ] 2.2 Caso de uso "Obtener perfil" (incluye `isComplete` calculado) y verificar con tests unitarios "perfil completo" y "perfil incompleto"
- [ ] 2.3 Caso de uso "Generar URL de subida de CV" y "Confirmar CV subido" (verifica el objeto en S3 antes de guardar la key) y verificar con tests unitarios "subir CV" y "formato no soportado"
- [ ] 2.4 Guard de pertenencia (un voluntario solo accede a su propio perfil) y verificar con tests unitarios "acceso al perfil propio" y "acceso al perfil de otro voluntario"

## 3. Persistencia (TypeORM)

- [ ] 3.1 Entidad TypeORM `PerfilOrmEntity` (relación 1:1 con `UserOrmEntity`) implementando `PerfilRepositoryPort`
- [ ] 3.2 Migración TypeORM para la tabla `perfiles` (`npm run migration:generate -- src/migrations/AddPerfiles`) y verificar con `npm run migration:run` + `npm run migration:revert` que aplica y revierte limpio

## 4. Adaptadores de salida

- [ ] 4.1 `S3CvStorageAdapter` implementando `CvStoragePort` (URL prefirmada con expiración corta, scoping por `userId`, `HEAD` para confirmar existencia) y verificar con test unitario que la URL generada expira y que el scoping por usuario es correcto

## 5. Adaptadores de entrada (HTTP)

- [ ] 5.1 `PerfilController`: `GET /perfil`, `PUT /perfil`, `POST /perfil/cv/upload-url`, `POST /perfil/cv/confirmar`, protegidos por el guard de rol `voluntario` (de `identidad`)

## 6. Verificación de extremo a extremo

- [ ] 6.1 Test e2e: guardar perfil con los 3 campos obligatorios → `isComplete = true`, y verificar que pasa en CI (`npm run test:e2e`)
- [ ] 6.2 Test e2e: pedir URL de subida → subir el archivo → confirmar → el perfil refleja el CV, y verificar que pasa en CI

## Workflow follow-up

- Archivar el change una vez revisado e implementado.

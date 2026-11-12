# Tasks

> Base de datos: no hay migración. `profile_photo_key` ya es nullable y la completitud se calcula al leer; la entidad ORM no cambia.

## 1. Dominio de perfiles (con tests)

- [x] 1.1 Quitar `profilePhoto` de `PROFILE_MISSING_FIELDS` y de `missingFields` en `domain/profile.ts`, y de la lista del perfil vacío en `application/profile-presenter.ts`; verificar con `npm run build`
- [x] 1.2 Actualizar `domain/profile.spec.ts`: los campos faltantes ya no incluyen `profilePhoto` y un perfil con todos los campos requeridos sin foto es completo; verificar con `npm run test`

## 2. Postulación sin foto (e2e)

- [x] 2.1 Ajustar `test/profile-api.e2e-spec.ts` para que `missingFields` no espere `profilePhoto` y agregar un caso: perfil completo sin foto devuelve `isComplete = true`; verificar con `npm run test:e2e` contra una base de pruebas (`DB_NAME` distinta de la de desarrollo)
- [x] 2.2 Agregar un caso e2e en el que un voluntario sin foto, con el resto del perfil completo, postula con éxito; verificar con `npm run test:e2e`

## 3. Verificación

- [x] 3.1 Correr `npm run lint`, `npm run build`, `npm run test` y `npm run test:e2e` sin errores

## Workflow follow-up

- Implementar junto con el change hermano `update-perfil-foto-opcional` de oportunext-frontend (indicador de completitud).
- Archivar el change una vez revisado e implementado.
- Pendiente aparte: imágenes del perfil del voluntario y de la organización en Cloudinary, y que el backend no arranque en producción con `PROFILE_STORAGE_DRIVER=memory`.

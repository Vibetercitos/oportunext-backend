## 1. Infraestructura común

- [x] 1.1 Crear `src/shared/infrastructure/cloudinary.ts` con `CloudinaryCredentials`, `CloudinaryClient`, `signRequest`, `httpCodeOf` y `cloudinaryCredentialsFrom(config)`
- [x] 1.2 Hacer que `CloudinaryImageStorage` (convocatorias) use esas utilidades, reexportando lo que importan sus pruebas

## 2. Configuración

- [x] 2.1 `PROFILE_STORAGE_DRIVER` acepta `memory | s3 | cloudinary`; sin valor, `cloudinary` en producción y `memory` en el resto
- [x] 2.2 La validación del entorno falla con `memory` en producción
- [x] 2.3 Pruebas unitarias de la resolución del driver y de la regla de producción
- [x] 2.4 Actualizar `.env.example`, `CI_CD.md` (activar la entrega de PDF en Cloudinary) y `docker-compose.yml` (la imagen corre en producción)

## 3. Contrato de subida

- [x] 3.1 `ProfileUploadTarget` y `OrganizationUploadTarget` suman `method` y `fields`
- [x] 3.2 Los adaptadores `memory` y S3 responden `method: 'PUT'` y `fields: {}`

## 4. Perfiles en Cloudinary

- [x] 4.1 `CloudinaryProfileFileStorage`: firma de subida privada (`authenticated`) por tipo, con carpeta del usuario, formatos y validación de tipo y tamaño declarados
- [x] 4.2 `assertObjectExists`: carpeta, existencia, `asset_folder`, formato y tamaño; borra el recurso si no cumple
- [x] 4.3 `createReadUrl`: URL firmada para imágenes y `private_download_url` de 5 minutos para el CV, sin `attachment` para que se pueda previsualizar
- [x] 4.4 Registrar el driver en `ProfileModule`
- [x] 4.5 Pruebas unitarias del adaptador (firma, carpeta ajena, archivo que no cumple, URLs, sin credenciales)

## 5. Organizaciones en Cloudinary

- [x] 5.1 `CloudinaryOrganizationFileStorage`: subida pública con carpeta de la organización, validación al confirmar y URL de la CDN
- [x] 5.2 Registrar el driver en `IdentityModule`
- [x] 5.3 Pruebas unitarias del adaptador

## 6. Verificación

- [x] 6.1 `npm run lint`, `npm run build`, pruebas unitarias y e2e (contra `oportunext_test`)
- [x] 6.2 Prueba contra la cuenta de Cloudinary en el despliegue, con Playwright: subir foto, CV y logo, confirmar y abrir las URLs (la foto sin firma responde 401; el CV del postulante se descarga como PDF con enlace que vence)

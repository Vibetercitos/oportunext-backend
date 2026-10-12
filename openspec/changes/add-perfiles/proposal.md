# Proposal

## Why

El voluntario necesita un perfil de postulante antes de poder aplicar a convocatorias. Este perfil concentra sus datos personales básicos, ubicación, disponibilidad, habilidades, intereses, experiencia, bio, CV e imágenes públicas de perfil. La búsqueda por filtros, la revisión de postulantes y el matching del MVP 2 dependen de estos datos.

La cuenta, el rol, la sesión, el estado de usuario y el consentimiento base ya viven en `identidad`; `perfiles` solo describe al voluntario como postulante.

## What Changes

- El voluntario completa su perfil con nombres, apellidos, documento de identidad, fecha de nacimiento, ubicación aproximada, foto de perfil, foto de banner, galería de fotos, habilidades, intereses, experiencia, bio, disponibilidad y CV.
- El sistema permite guardar un perfil con los mínimos duros: nombres, apellidos, tipo y número de documento.
- El sistema marca el perfil como completo cuando tiene todo llenado excepto galería de fotos y foto de banner.
- El CV es opcional, PDF, reemplazable y solo se conserva el vigente.
- El sistema permite subir y reemplazar foto de perfil, banner, galería y CV mediante almacenamiento externo.
- El perfil es privado: el voluntario ve su propio perfil; gestores solo ven perfiles de postulantes a convocatorias de su organización; administradores pueden verlo para soporte/auditoría.
- Las organizaciones pueden ver el perfil completo del postulante, pero no el número de documento por ahora.

## Capabilities

### New Capabilities
- `perfiles`: datos del perfil del voluntario, su estado de completitud y la gestión de CV e imágenes del perfil.

### Modified Capabilities
(ninguna)

## Impact

- **Backend**: nuevo módulo `perfiles`, con dependencia de `identidad` (el perfil pertenece a un usuario con rol `voluntario`).
- Bloquea o informa la postulación cuando el perfil no está completo, según defina `postulaciones`.
- Provee a `postulaciones` los datos del postulante visibles para gestores autorizados.
- Requiere almacenamiento de archivos para CV e imágenes — AWS S3 según la arquitectura del MVP 1.

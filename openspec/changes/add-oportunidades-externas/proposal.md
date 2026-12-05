# Propuesta: oportunidades externas de fuentes oficiales

## Why

oXtunity amplía su alcance a todas las oportunidades que fortalecen la trayectoria académica y profesional de los estudiantes (becas, investigación, prácticas, programas), no solo voluntariados. Sin organizaciones con convocatorias propias, el catálogo se ve vacío al lanzar. [ADR-023](https://github.com/Vibetercitos/oportunext-arquitectura/blob/main/docs/adr/20261204-adr-023-ampliar-el-catalogo-a-oportunidades-academicas-con-ingesta-curada.md) decide un solo catálogo con `origin` y `type`, alimentado por conectores a fuentes oficiales.

## What Changes

- Las convocatorias tienen `origin` (`native` | `external`) y `type` (voluntariado, beca, fellowship, prácticas, summer school, intercambio, investigación, evento, concurso, liderazgo). Las existentes quedan como `native` / `volunteering`.
- Las externas no tienen organización registrada ni postulación interna: guardan institución, enlace oficial, financiamiento, país de destino, niveles de estudio, a quién está dirigida, fuente y clave en la fuente.
- Nuevo módulo `ingestion` con conectores a fuentes oficiales: base de becas del DAAD (programas abiertos a Perú), catálogo Erasmus Mundus de la Comisión Europea y campañas de becas del PRONABEC. Respeta `robots.txt`, se identifica con un `User-Agent` con contacto, espacia las peticiones por dominio y guarda solo datos fácticos con un resumen propio.
- Un cron diario de Railway ejecuta la ingesta: crea, actualiza y retira lo que cada fuente deja de publicar. Las fuentes oficiales se publican sin revisión previa (decisión del equipo para maximizar el catálogo); la calidad se controla con denuncias.
- La búsqueda pública devuelve ambas, con filtro por `type`. Las recomendaciones y la postulación siguen siendo solo para `native`.

## Capabilities

### Modified Capabilities

- `convocatorias`: tipos y origen de las convocatorias, convocatorias externas en la búsqueda e ingesta desde fuentes oficiales.

## Impact

- Migración aditiva en `opportunities` (`organization_id` y `created_by` pasan a opcionales con un CHECK que los exige para `native`).
- Nuevo servicio cron en Railway (`npm run start:ingestion`), con las mismas variables de base de datos que la API.
- El frontend muestra el tipo, la institución y el botón «Postular en el sitio oficial».

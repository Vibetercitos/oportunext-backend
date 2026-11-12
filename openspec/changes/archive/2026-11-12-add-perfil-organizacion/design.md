# Design

## Context

Extiende `organizaciones` (dentro de `identidad`). `Organization` hoy solo tiene `name` + `isActive`. `Actor.orgId` ya identifica la organización del gestor autenticado — no hace falta nada nuevo en `identidad`/sesión para autorizar "solo edita la suya".

## Goals / Non-Goals

**Goals:**
- Reusar el patrón de `perfiles` (puerto de storage, URL prefirmada, key con prefijo por dueño) para el logo y la galería, en vez de inventar uno nuevo.
- Que el catálogo de rubro/categoría sea el mismo contrato que ya usan los intereses del voluntario — el backend no valida contra un catálogo propio.

**Non-Goals:**
- Catálogo de rubros en el backend (decisión: vive en el frontend, igual que intereses de `perfiles`).
- Historial de voluntariados con métricas — es una lectura directa de `convocatorias/publicacion`, no una tabla nueva.

## Decisions

### Rubro como string libre normalizado, no enum
`rubro: string | null`, normalizado (trim, colapsar espacios), sin validar contra una lista cerrada en el backend.

**Por qué:** mismo criterio que `interests` en `perfiles` (`design.md` de esa capability): "el backend acepta strings normalizados para no bloquear al frontend... las categorías válidas viven como contrato compartido con frontend". El rubro de organización usa el mismo catálogo que los intereses del voluntario, así que hereda la misma decisión.

### Logo y galería reusan el patrón de `ProfileFileStoragePort`, puerto propio
Nuevo `OrganizationFileStoragePort` (misma forma que `ProfileFileStoragePort`: `createUploadTarget`, `assertObjectExists`, `createReadUrl`), implementado por `S3OrganizationFileStorage` sobre el mismo bucket (`AWS_S3_PROFILE_BUCKET`), con prefijo `organizations/{organizationId}/...` en vez de `profiles/{userId}/...`.

**Por qué puerto propio y no reusar el de `perfiles`:** son módulos (`identity` posee `organizaciones`, `profile` posee `perfiles`) con límites hexagonales separados — "escrituras en datos de otro módulo solo por su puerto público" (convención del proyecto). Compartir el bucket de S3 es un detalle de infraestructura, no una dependencia entre módulos de dominio.

### Lista de convocatorias publicadas: lectura directa, no relación nueva
El endpoint de perfil público de organización consulta `convocatorias` filtrando por `organizationId` y `status = publicada`, vía un puerto de solo lectura que expone `convocatorias/publicacion` — no se guarda una lista aparte en `organizations`.

**Por qué:** es exactamente el mismo patrón que `moderacion` → `convocatorias/publicacion` (puerto público, sin tabla duplicada).

**Nota:** `convocatorias/publicacion` todavía no está implementado — este change deja el puerto definido pero el adaptador puede devolver una lista vacía hasta que esa capability exista; no es un bloqueante para lo demás (editar/ver el perfil de la organización funciona igual).

## Riesgos / Trade-offs

- **[Riesgo]** El rubro sin catálogo en backend permite valores inconsistentes si el frontend tiene un bug → **[Mitigación]** mismo riesgo ya aceptado para `interests` en `perfiles`; mismo plan de mitigación (contrato compartido, migrar a catálogo backend si hace falta).

## Migration Plan

1. Migración TypeORM: nuevas columnas en `organizations` (`description`, `category`, `department`, `province`, `district`, `logo_key`, `gallery_keys`, `social_links`).
2. Sin datos previos que migrar (todas nullable/con default).
3. Rollback: `npm run migration:revert`.

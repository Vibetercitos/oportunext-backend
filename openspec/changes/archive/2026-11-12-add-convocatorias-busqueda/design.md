# Design

## Context

Lee la tabla `opportunities` de `convocatorias/publicacion` (mismo módulo `opportunity`), los nombres de la división territorial (`ubicaciones`), el estado de las organizaciones y el distrito del perfil del voluntario. La interfaz la definen los mocks "Descubrir / Buscar (mapa)" y "Detalle de convocatoria" del frontend.

## Goals / Non-Goals

**Goals:**
- Que los voluntarios encuentren las convocatorias publicadas con los filtros del mock, incluidas la lista y el mapa, con una sola consulta paginada.
- Distancias correctas con índices, sin traer todas las filas a memoria.

**Non-Goals:**
- Ranking por relevancia o matching (Matching IA, MVP 2).
- Guardar la ubicación del navegador (no se persiste).
- Convocatorias guardadas o favoritas.

## Decisions

### Lectura propia dentro del módulo `opportunity`
`OpportunitySearchPort` (buscar con criterios y leer una visible) es un puerto de lectura separado de `OpportunityRepositoryPort`. Lo implementa `TypeOrmOpportunitySearch` con un query builder sobre `opportunities`, con JOIN de solo lectura a `organizations` (estado activo y nombre) y a la división territorial (nombres).

**Por qué:** lectura y escritura tienen necesidades distintas (texto completo y distancia frente a invariantes de dominio); comparten tabla, no puerto.

### Visibilidad
Visible = `status = 'published'`, `end_date >= hoy en America/Lima` y organización activa. Es la misma regla para la búsqueda, el mapa, "cerca de mí" y el detalle; una convocatoria no visible responde 404 en el detalle.

### Franjas horarias
`timeSlots`: lista sin repetidos de `weekday_mornings`, `weekday_afternoons`, `weekday_evenings` y `weekends` (el mismo vocabulario que la disponibilidad del perfil del voluntario, sin `flexible`). Opcional en el borrador y al menos una para publicar. El filtro "Cuándo" devuelve las convocatorias que comparten al menos una franja con las elegidas.

**Por qué:** el horario en texto libre ("Sábados de 9:00 a 12:00") no se puede filtrar de forma confiable. **Alternativa descartada:** inferir la franja del texto; frágil y ambigua.

### Texto completo en español sin tildes
Columna generada `search_vector` = `to_tsvector('spanish', …)` sobre título, descripción y habilidades, pasadas a minúsculas y sin tildes con `translate` (inmutable, así que sirve en una columna generada), con índice GIN. La consulta usa `websearch_to_tsquery('spanish', …)` con la misma normalización.

**Por qué:** ADR-009; `unaccent` no es inmutable y no se puede usar en una columna generada.

### Distancia con `cube` y `earthdistance`
ADR-015. Índice GiST sobre `ll_to_earth(latitude, longitude)`; el radio filtra con `earth_box(...) @> ll_to_earth(...)` más `earth_distance(...) <= radio` (el `earth_box` es un cuadrado que contiene al círculo), y el orden es por `earth_distance`. Ambas extensiones están disponibles en el Postgres 18 de Railway y el usuario de la aplicación puede crearlas.

### Punto de referencia de "cerca de mí"
- `near=here` con `lat` y `lng`: la ubicación del navegador, solo para esa consulta.
- `near=profile`: `VolunteerLocationPort` lee el departamento, la provincia y el distrito del perfil (adaptador de solo lectura sobre `profiles`) y `LocationPort.findDistrictByNames` da su punto central. Si el perfil no tiene un distrito reconocible, responde 400 `PROFILE_LOCATION_MISSING`, para que el frontend pida compartir la ubicación o completar el perfil.

La respuesta incluye `reference: { lat, lng, source: 'browser' | 'profile', place }` para centrar el mapa y mostrar "Wanchaq, Cusco".

### Perfil de la organización
`OpportunityModule` exporta un adaptador de `OrganizationOpportunitiesPort` (de `identity`) que devuelve las convocatorias visibles de la organización como `{ id, title, area }`, con `area` = la categoría (`education`…); el frontend la muestra con su nombre. `IdentityModule` importa ese proveedor en lugar del adaptador vacío.

### Rutas
`GET /opportunities/:id` convive con `GET /opportunities/mine`: el controlador de búsqueda se registra después de `OpportunityController`, así `/mine` coincide primero.

## Contrato de la API

Cualquier usuario con sesión. Listas como valores separados por comas.

`GET /opportunities?q&category&modality&timeSlot&from&to&department&province&district&includeRemote&near&lat&lng&radiusKm&page&pageSize`

| Parámetro | Valores |
|---|---|
| `q` | texto, hasta 100 caracteres |
| `category` | `education,environment,health,culture,animals,food` |
| `modality` | `in_person,hybrid,remote` |
| `timeSlot` | `weekday_mornings,weekday_afternoons,weekday_evenings,weekends` |
| `from`, `to` | `YYYY-MM-DD`: convocatorias cuyo periodo se cruza con ese rango |
| `department`, `province`, `district` | código del INEI (2, 4 o 6 dígitos); se usa el más específico |
| `includeRemote` | `true` para sumar las virtuales a un filtro de ubicación (por defecto `false`) |
| `near` | `here` (exige `lat` y `lng`) o `profile` |
| `radiusKm` | `5`, `10`, `25` o `50` (por defecto `10`) |

Respuesta 200: `{ items: OpportunitySummary[], total, page, pageSize, reference: { lat, lng, source, place } | null }`, de la más reciente a la más antigua, o por distancia con `near`.

`OpportunitySummary` = `{ id, title, category, modality, timeSlots, schedule, startDate, endDate, slots, skills, organization: { id, name }, place: { district, province, department } | null, point: { lat, lng } | null, coverImage: { url } | null, distanceKm | null, publishedAt }`.

`GET /opportunities/:id?near&lat&lng` → 200 `OpportunitySummary` + `{ description, requirements, address, gallery: [{ url }] }`; 404 `NOT_FOUND` si no es visible.

Errores: 400 `VALIDATION_ERROR` (parámetros), 400 `PROFILE_LOCATION_MISSING`, 401.

`Opportunity` e `OpportunityInput` de `convocatorias/publicacion` suman `timeSlots`.

## Riesgos / Trade-offs

- **[Riesgo]** Una migración que crea extensiones puede fallar en el despliegue y dejar la API sin arrancar → **[Mitigación]** comprobado en Railway: `cube` y `earthdistance` disponibles y el usuario es administrador; `CREATE EXTENSION IF NOT EXISTS`.
- **[Riesgo]** El distrito del perfil es texto libre y puede no coincidir con el INEI → **[Mitigación]** comparación sin tildes ni mayúsculas; si no coincide, `PROFILE_LOCATION_MISSING` y el voluntario comparte su ubicación.
- **[Riesgo]** Las convocatorias publicadas antes de este cambio no tienen franjas → **[Mitigación]** siguen visibles; solo no aparecen al filtrar por "Cuándo". En Railway todavía no hay ninguna.

## Migration Plan

1. `AddOpportunitySearch`: extensiones, tipo `opportunity_time_slot`, columna `time_slots`, columna generada `search_vector` e índices GIN (texto y franjas) y GiST (distancia).
2. Despliegue: se aplica al arrancar (`DB_MIGRATIONS_RUN=true`). Rollback: `npm run migration:revert` (las extensiones quedan instaladas; no afectan a nada).

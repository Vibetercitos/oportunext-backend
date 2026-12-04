# Proposal

## Why

Hay tres catálogos de "causa" que no coinciden:

| Dónde | Valores | Validación |
|---|---|---|
| Intereses del perfil | `educacion, medio_ambiente, salud, cultura, alimentacion` (5) | ninguna: cualquier texto de 2 a 60 caracteres |
| Rubro de la organización | los mismos 5 (copia en el frontend) | ninguna: `varchar(60)` libre, aunque la spec `organizaciones` ya exige el catálogo |
| Categoría de la convocatoria | `education, environment, health, culture, animals, food` (6) | enum |

Efectos:

- Nadie puede declarar interés por **animales**.
- `INTEREST_TO_CATEGORY` no tiene ese valor, así que las convocatorias de animales nunca suman en el componente "causa" del matching (23 % del puntaje).
- El rubro acepta cualquier texto.
- Una organización que trabaja en dos causas tiene que elegir una.

Es el change C1 de `oportunext-arquitectura/docs/investigacion/plan-correccion-datos.md`.

## What Changes

- **Un solo catálogo** (`src/shared/domain/cause.ts`): `education, environment, health, culture, animals, food`, los mismos códigos de la categoría de la convocatoria (que pasa a reexportarlos).
- **Intereses del perfil:** se validan contra el catálogo. Los valores viejos en español (`educacion`, `medio_ambiente`, …) se aceptan y se traducen. Un valor fuera del catálogo responde 400.
- **Organización:** `causes` (lista de 1 a 3 causas del catálogo) reemplaza a `category`. Durante la expansión la API acepta `category` (traducido a `causes: [x]`) y sigue devolviendo `category` (la primera causa) junto con `causes`.
- **Matching:** compara códigos directamente; se elimina `INTEREST_TO_CATEGORY`. `MODEL_VERSION = 'content-v1.1'`.
- **Migración `UnifyCauses`:** traduce los intereses guardados y crea `organizations.causes` desde `category`. Descarta los valores que no corresponden a ninguna causa.

## Capabilities

### New Capabilities

### Modified Capabilities
- `perfiles`: los intereses salen del catálogo único de causas, que incluye animales.
- `organizaciones`: el rubro pasa a ser hasta 3 causas del catálogo único.
- `recomendaciones`: la causa se compara con el catálogo único.

## Impact

- `shared/domain/cause.ts` (nuevo); dominios de `profile`, `identity` (organización), `opportunity` (reexporta) y `recommendation`.
- Base de datos: migración `UnifyCauses`; columna `organizations.causes jsonb`. `organizations.category` se sigue escribiendo (primera causa) hasta la contracción.
- API:
  - `PUT /perfil` y `GET /perfil` usan los códigos en inglés.
  - El perfil de la organización suma `causes`, y `category` queda como compatibilidad.
- **Orden de despliegue:** primero el frontend (`update-catalogo-causas` en oportunext-frontend). Ya envía los códigos nuevos, que el backend actual guarda como texto, y lee códigos viejos y nuevos. Después este backend.
- Contracción posterior: dejar de aceptar los códigos en español y `category`; eliminar `organizations.category`.

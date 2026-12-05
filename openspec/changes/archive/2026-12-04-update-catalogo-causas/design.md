# Design

## Catálogo

`src/shared/domain/cause.ts` exporta `CAUSES`, el tipo `Cause` y `toCause(value)`:

- Devuelve el código si `value` ya es un código.
- Traduce los alias en español: `educacion`, `medio_ambiente`, `ambiente`, `salud`, `cultura`, `animales` y `alimentacion`, sin distinguir mayúsculas ni tildes.
- Devuelve `null` en otro caso.

`OPPORTUNITY_CATEGORIES` pasa a ser `CAUSES`, de modo que el enum `opportunity_category` de PostgreSQL no cambia.

## Perfil

`interests` sigue siendo `jsonb` (lista de strings), ahora con valores de `CAUSES`. `normalizeInterests` traduce con `toCause`, elimina duplicados y responde `ValidationError` en `interests.<i>` si algún valor no se puede traducir. El esquema zod deja de limitar a 50 elementos (el máximo real es 6).

## Organización

- Columna nueva `causes jsonb NOT NULL DEFAULT '[]'`.
- `OrganizationProfileInput` acepta `causes?: string[]` (de 0 a 3, traducidos con `toCause`) o, si no llega, `category?: string | null`, que se traduce a `[category]`. Si llegan los dos, manda `causes`.
- `props.category` deja de existir en el dominio. El repositorio escribe `category = causes[0] ?? null` para que un rollback siga viendo el rubro.
- El presentador devuelve `causes` y `category` (`causes[0] ?? null`).

## Migración `UnifyCauses`

- `up`:
  - `profiles.interests`: cada elemento se traduce con un `CASE` equivalente a `toCause`, se descartan los nulos y se eliminan duplicados.
  - `organizations`: se agrega `causes` y se llena con la traducción de `category`.
  - Antes, la migración cuenta cuántos valores se descartan y lo anota en el log del despliegue.
- `down`: traduce los intereses de vuelta a los alias en español y elimina `organizations.causes`. `category` ya está al día por la escritura doble.

## Matching

`content-scorer` usa `new Set(volunteer.interests.map(toCause))`. Como las convocatorias de animales ahora pueden sumar, el puntaje puede cambiar y la versión del modelo pasa a `content-v1.1`. El conjunto de evaluación (`test/matching-eval`) se actualiza a los códigos y da los mismos valores (precision@3 = 1.000, precision@5 = 0.711). Ningún perfil del conjunto depende de la causa de animales para ordenarse, así que esa corrección la cubren las pruebas unitarias de `ContentScorer`.

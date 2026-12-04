# Proposal

## Why

oXtunity se va a difundir por LinkedIn. Hoy la búsqueda y el detalle de una convocatoria piden iniciar sesión, así que quien abre un enlace compartido ve el login en lugar de la convocatoria y se pierde. Explorar sin cuenta baja la fricción: la cuenta se pide recién al postular.

## What Changes

- `GET /opportunities` y `GET /opportunities/:id` aceptan visitantes sin sesión (`@OptionalAuth()`): sin token responden como a cualquier usuario; con token se comportan igual que hoy, y un token inválido sigue siendo 401 para que el cliente renueve la sesión.
- Un visitante sin sesión no tiene distrito de perfil: `near=profile` responde `PROFILE_LOCATION_MISSING` en la búsqueda y omite la distancia en el detalle. `near=here` funciona igual.
- El resto sigue privado: postular, recomendaciones, `/opportunities/mine`, perfiles y administración.

## Fuera de alcance

Perfil público de la organización y su lista de convocatorias (siguen requiriendo sesión).

## Impact

- `decorators.ts` (`OptionalAuth`), `jwt-auth.guard.ts`, `opportunity-search.controller.ts`, `ReferenceResolver`/casos de uso de búsqueda y sus pruebas.
- Los endpoints públicos quedan cubiertos por el límite general por IP (`THROTTLE_GENERAL_LIMIT`, almacenado en Redis).

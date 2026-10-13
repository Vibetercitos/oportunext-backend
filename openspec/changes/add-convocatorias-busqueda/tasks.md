# Tasks

## 1. Franjas horarias en la convocatoria

- [x] 1.1 Dominio: `timeSlots` (lista sin repetidos de `weekday_mornings`, `weekday_afternoons`, `weekday_evenings` y `weekends`), opcional en el borrador y obligatoria para publicar; verificar con tests unitarios "Sin franja horaria" y que los valores fuera de la lista se rechazan
- [x] 1.2 Contrato y persistencia: `timeSlots` en el esquema Zod, la respuesta, el modelo ORM, el mapper y la migración `AddOpportunityTimeSlots` (aplica y revierte limpio), y verificar con la prueba de persistencia y los e2e de publicación

## 2. Puertos y casos de uso de búsqueda (con tests de dominio)

- [x] 2.1 Puertos `OpportunitySearchPort` (buscar con criterios y leer una visible) y `VolunteerLocationPort` (distrito del perfil)
- [x] 2.2 Casos de uso "Buscar convocatorias" y "Ver el detalle": criterios, punto de referencia (navegador o perfil) y visibilidad; verificar con tests unitarios "Sin permiso de ubicación del navegador", "Perfil sin distrito" y que el radio solo acepta 5, 10, 25 o 50 km

## 3. Persistencia

- [x] 3.1 Migración `AddOpportunitySearch`: extensiones `cube` y `earthdistance`, tipo y columna `time_slots`, columna generada `search_vector` e índices GIN y GiST; verificar que `npm run migration:run` y `npm run migration:revert` aplican y revierten limpio
- [x] 3.2 `TypeOrmOpportunitySearch` (texto, filtros, ubicación, distancia y visibilidad con JOIN de solo lectura) y verificar con prueba de integración contra Postgres "Búsqueda por texto", "Varios filtros combinados", "Filtro por departamento", "Virtuales excluidas por defecto", "Fuera del radio elegido", "Organización desactivada" y "Convocatoria dada de baja o vencida excluida"
- [x] 3.3 `ProfileVolunteerLocation`: distrito del perfil en modo solo lectura y su punto central con `LocationPort`, y verificar con prueba de integración

## 4. Adaptadores de entrada (HTTP)

- [ ] 4.1 `OpportunitySearchController` (`GET /opportunities` y `GET /opportunities/:id`) con validación Zod, registrado después de `OpportunityController`; verificar con tests e2e los códigos del contrato y que `GET /opportunities/mine` sigue funcionando

## 5. Perfil de la organización

- [ ] 5.1 Adaptador de `OrganizationOpportunitiesPort` con las convocatorias visibles, en lugar del adaptador vacío, y verificar con test e2e "Perfil con convocatorias publicadas"

## 6. Verificación de extremo a extremo

- [ ] 6.1 Test e2e: publicar convocatorias en tres departamentos → filtrar por uno → solo esa aparece, y verificar que pasa en CI (`npm run test:e2e`)
- [ ] 6.2 Test e2e: "cerca de mí" con radio de 10 km excluye una convocatoria a unos 15 km, y con `near=profile` usa el distrito del perfil; verificar que pasa en CI

## Workflow follow-up

- Avisar a Alwin que el perfil de organización ya recibe convocatorias reales (`area` es la categoría en inglés).
- Archivar el change una vez revisado e implementado.

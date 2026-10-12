# Tasks

## 1. Dominio y puertos

- [ ] 1.1 Definir los puertos `ConvocatoriaBusquedaRepositoryPort` (texto + filtros) y `DistanceQueryPort` (cerca de mí) como interfaces de dominio

## 2. Casos de uso (con tests de dominio)

- [ ] 2.1 Caso de uso "Buscar convocatorias" (texto + filtros de área, modalidad, horario, fecha, solo publicadas y vigentes) y verificar con tests unitarios "búsqueda sin filtros", "varios filtros combinados", "convocatoria dada de baja o vencida excluida", "organización desactivada" y "organización reactivada"
- [ ] 2.2 Caso de uso "Filtrar por ubicación" (departamento/provincia/distrito + incluir virtuales) y verificar con tests unitarios "filtro por departamento" y "virtuales excluidas por defecto"
- [ ] 2.3 Caso de uso "Cerca de mí" (con/sin ubicación del navegador, radio, excluye virtuales) y verificar con tests unitarios los 4 escenarios del requirement
- [ ] 2.4 Caso de uso "Detalle de convocatoria" y verificar con test unitario "ver el detalle"

## 3. Persistencia (TypeORM) e índices

- [ ] 3.1 Implementación del repositorio de búsqueda con TypeORM (query builder para texto + filtros)
- [ ] 3.2 Migración TypeORM: índice full-text (GIN, ADR-009) y el soporte de distancia elegido (PostGIS o `cube`/`earthdistance`) sobre `convocatorias` (`npm run migration:generate -- src/migrations/AddBusquedaIndices`) y verificar con `npm run migration:run` + `npm run migration:revert`

## 4. Adaptadores de salida

- [ ] 4.1 `DistanceQueryAdapter` con la extensión elegida, y verificar con test de integración contra Postgres local que el radio y el orden por distancia son correctos

## 5. Adaptadores de entrada (HTTP)

- [ ] 5.1 `BusquedaConvocatoriasController`: `GET /convocatorias` (texto + filtros + ubicación + cerca de mí), `GET /convocatorias/:id`, protegidos por el guard de rol `voluntario`

## 6. Verificación de extremo a extremo

- [ ] 6.1 Test e2e: publicar 3 convocatorias en distintos departamentos → filtrar por uno → solo esa aparece, y verificar que pasa en CI (`npm run test:e2e`)
- [ ] 6.2 Test e2e: "cerca de mí" con radio de 10km excluye una convocatoria a 15km, y verificar que pasa en CI

## Workflow follow-up

- Archivar el change una vez revisado e implementado.
- Depende de que `convocatorias/publicacion` esté implementado primero (misma tabla).

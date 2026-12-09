# Tareas

Pendientes de que el equipo decida las opciones de `design.md` (dónde se vectoriza la consulta y el costo).

- [ ] 0. ADR-025 en `oportunext-arquitectura` y fila en la tabla de ADR de `CLAUDE.md`
- [ ] 1. Postgres con pgvector en `docker-compose*.yml` y CI (`pgvector/pgvector:pg16`)
- [ ] 2. Migración: `CREATE EXTENSION vector` y tabla `opportunity_embeddings` (+ modelo ORM)
- [ ] 3. `EmbeddingPort` + adaptador de Transformers.js (`multilingual-e5-small` q8, prefijos `query:`/`passage:`, carga perezosa) + adaptador determinista para pruebas
- [ ] 4. Caso de uso `RefreshOpportunityEmbeddings` (hash del texto, solo visibles, idempotente) y cron `embed-opportunities` (+ script `start:embeddings`)
- [ ] 5. `SearchCriteria.queryEmbedding`; el caso de uso lo llena y cae a full-text si falla
- [ ] 6. Adaptador SQL: `ts_rank_cd` + rama semántica (top 30, umbral) + RRF k=60 con filtros, paginación y total
- [ ] 7. Pruebas e2e: CA1–CA5 con el adaptador determinista
- [ ] 8. `test/search-eval` (catálogo de ~60 y ~40 búsquedas) + `npm run eval:search` con MRR@10 de las 4 variantes y umbral
- [ ] 9. Dockerfile `node:24-slim` (sin root, sin npm) y caché del modelo en CI
- [ ] 10. Medir RAM y latencia en Railway `development` y calibrar `SEMANTIC_MIN_SIMILARITY`

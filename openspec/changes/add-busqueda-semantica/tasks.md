# Tareas

- [ ] 0. ADR-025 en `oportunext-arquitectura` (borrador en la rama `docs/adr-025-busqueda-semantica`, sin push) y fila en la tabla de ADR de `CLAUDE.md` (hecha)
- [x] 1. Postgres con pgvector en `docker-compose*.yml` y CI (`pgvector/pgvector:pg16`)
- [x] 2. Migración: `CREATE EXTENSION vector` y tabla `opportunity_embeddings` (+ modelo ORM)
- [x] 3. `EmbeddingPort` + adaptador de Transformers.js (`multilingual-e5-small` q8, prefijos `query:`/`passage:`, carga perezosa) + adaptador determinista para pruebas
- [x] 4. Caso de uso `RefreshOpportunityEmbeddings` (hash del texto, solo visibles, idempotente) y job periódico dentro del API (`EmbeddingRefreshScheduler`)
- [x] 5. `SearchCriteria.semantic`; el caso de uso lo llena y cae a full-text si falla
- [x] 6. Adaptador SQL: `ts_rank_cd` + rama semántica (top 30, umbral) + RRF k=60 con filtros, paginación y total
- [x] 7. Pruebas e2e: CA1–CA5 con el adaptador determinista
- [x] 8. `test/search-eval` (catálogo de ~60 y ~40 búsquedas) + `npm run eval:search` con MRR@10 de las 4 variantes y umbral
- [x] 9. Dockerfile `node:24-slim` (sin root, sin npm) y caché del modelo en CI
- [x] 10a. Calibrar `SEMANTIC_MIN_SIMILARITY` (0,82)
- [ ] 10b. Medir RAM y latencia en Railway `development` con `EMBEDDINGS_PROVIDER=transformers` (lo hace el equipo al desplegar)

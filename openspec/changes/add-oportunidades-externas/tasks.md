# Tareas

## 1. Modelo y búsqueda
- [x] 1.1 Migración: `origin`, `type`, campos de externas, CHECKs e índice único `(source, source_key)`
- [x] 1.2 Modelo ORM y tipos de dominio (`opportunity-kind`)
- [x] 1.3 Búsqueda: LEFT JOIN de organización, visibilidad de externas, filtro por tipo, orden nativas primero
- [x] 1.4 Recomendaciones, postulación y agregado solo para `native`; denuncias con nombre de institución

## 2. Ingesta
- [x] 2.1 Puerto público `ExternalOpportunityCatalogPort` y adaptador TypeORM con upsert y retiro
- [x] 2.2 Módulo `ingestion`: puertos `OpportunitySource` y `PageFetcher`, caso de uso `IngestOpportunities`
- [x] 2.3 Fetcher cortés (robots.txt, User-Agent, 1 petición/s por dominio)
- [x] 2.4 Conectores DAAD, Erasmus Mundus y PRONABEC con pruebas de sus parsers
- [x] 2.5 Script de cron `start:ingestion` y prueba e2e del catálogo

## 3. Despliegue
- [ ] 3.1 Servicio cron en Railway (diario) con las variables de base de datos de la API

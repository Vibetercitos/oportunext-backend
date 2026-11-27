## 1. Dominio (TypeScript puro, con pruebas)

- [x] 1.1 Tokenización y TF-IDF con similitud coseno
- [x] 1.2 `ContentScorer`: los cuatro componentes con los pesos de `content-v1` y la traducción de intereses a categorías
- [x] 1.3 `MatchRanker`: umbral, máximo 2 por organización y tope de 10
- [x] 1.4 `ExplanationBuilder`: razones y advertencias por plantilla

## 2. Aplicación

- [x] 2.1 Puertos `VolunteerProfilePort`, `CandidatesPort` y `RecommendationLogPort`
- [x] 2.2 Caso de uso `GetRecommendations` (perfil ausente o incompleto, candidatas, puntaje, ranking, registro)
- [x] 2.3 Pruebas del caso de uso con adaptadores en memoria

## 3. Infraestructura

- [x] 3.1 `OpportunityCatalogPort` público en `opportunity`: visibles hoy, con distancia al distrito del perfil
- [x] 3.1b `AppliedOpportunitiesPort` con una consulta de solo lectura sobre `applications` (ADR-005), para descartar las ya postuladas
- [x] 3.2 Adaptador de perfil sobre el puerto exportado por `profile`
- [x] 3.3 Migración y repositorio de `recommendations`
- [x] 3.4 Controlador `GET /recommendations` con rol `volunteer` y registro del módulo

## 4. Verificación

- [x] 4.1 e2e: recomendaciones ordenadas, filtros duros, máximo por organización, 403 para otros roles y fila registrada
- [x] 4.2 `npm run lint`, `npm run build`, pruebas unitarias y e2e (contra `oportunext_test`)
- [x] 4.3 Prueba en local con los datos de demostración

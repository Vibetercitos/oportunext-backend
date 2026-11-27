# Tasks

## 1. Evaluación fuera de línea

- [ ] 1.1 `test/matching-eval/dataset.ts`: ~8 perfiles sintéticos, catálogo de ~24 convocatorias con distancia por perfil y relevantes marcadas a juicio humano con su porqué; verificar que cada perfil tenga al menos 3 relevantes y que el archivo diga que el equipo debe revisar las etiquetas
- [ ] 1.2 `test/matching-eval/matching-eval.spec.ts`: pipeline de dominio por perfil, *precision@3* y *precision@5* promedio, tabla por perfil y aserción contra `MIN_PRECISION_AT_5`; verificar que `npm test` lo corre y que bajar un peso a 0 a mano lo hace fallar
- [ ] 1.3 Fijar `MIN_PRECISION_AT_5` con la medición de `content-v1` redondeada hacia abajo a 0.05 y documentar en el archivo cómo actualizarlo; agregar `npm run eval:matching` y verificar que imprime el detalle

## 2. Registro por petición

- [ ] 2.1 Migración `AddRecommendationFeedback` (`request_id`, `position`, `latency_ms`, `clicked_at` nulos e índice en `created_at`) y columnas en `RecommendationLogOrmEntity`; verificar con `migration:run` y `migration:revert` en la base local
- [ ] 2.2 `GetRecommendations`: identificador de petición, posición 1..n, latencia con `performance.now()` en el registro, e `id` de cada fila en la respuesta; actualizar `get-recommendations.use-case.spec.ts` (mismas petición y latencia, posiciones en orden, ids en la respuesta) y verificar que pasa

## 3. Clics

- [ ] 3.1 Puerto `RecommendationFeedbackPort` (`markClicked`, `existsFor`) y caso de uso `MarkRecommendationClicked` (204 primer clic y repetido, `NotFound` si no es del voluntario); pruebas unitarias del caso de uso que verifican los tres casos
- [ ] 3.2 Adaptador TypeORM (`UPDATE ... WHERE id AND volunteer_id AND clicked_at IS NULL`) y `POST /recommendations/:id/click` con `@Roles('volunteer')` y validación de UUID; e2e que verifica 204, 204 repetido sin cambiar la fecha, 404 de otro voluntario, 400 con id inválido y 403 de gestor

## 4. Métricas para el administrador

- [ ] 4.1 Puerto de consulta `RecommendationMetricsPort` y caso de uso `GetRecommendationMetrics` (valida `days` 1–365, por defecto 30); pruebas unitarias del rango
- [ ] 4.2 Adaptador con la consulta de la decisión de diseño (impresiones, clics, pares, postulaciones atribuidas con ventana de 14 días y `DISTINCT ON`) y `GET /admin/recommendations/metrics` con `@Roles('admin')`; e2e que verifica conteos y tasas con postulación dentro y fuera de la ventana, recomendada dos veces contada una sola vez, lista vacía, 400 fuera de rango y 403 de voluntario

## 5. Verificación

- [ ] 5.1 `npm run lint`, `npm run build`, `npm test` y `npm run test:e2e` contra `oportunext_test` en verde
- [ ] 5.2 Prueba manual en local: abrir recomendaciones, marcar un clic, postular y ver las métricas del admin reflejarlo

## Workflow follow-up

- Abrir el PR, esperar CI y fusionar; la migración se aplica sola al desplegar.
- Probar en el despliegue y archivar el change.

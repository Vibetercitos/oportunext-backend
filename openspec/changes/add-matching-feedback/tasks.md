# Tasks

## 1. Evaluación fuera de línea

- [x] 1.1 `test/matching-eval/dataset.ts`: ~8 perfiles sintéticos, catálogo de ~24 convocatorias con distancia por perfil y relevantes marcadas a juicio humano con su porqué; verificar que cada perfil tenga al menos 3 relevantes y que el archivo pida al equipo revisar las etiquetas
- [x] 1.2 `test/matching-eval/matching-eval.spec.ts`: pipeline de dominio por perfil, *precision@3* y *precision@5* promedio, tabla por perfil y aserción contra `MIN_PRECISION_AT_5`; verificar que `npm test` lo corre y que anular un peso a mano lo hace fallar
- [x] 1.3 Fijar `MIN_PRECISION_AT_5` con la medición de `content-v1` redondeada hacia abajo a 0.05, documentar en el archivo cómo actualizarlo y agregar `npm run eval:matching`; verificar que imprime el detalle

## 2. Posición, latencia y distrito no reconocido

- [x] 2.1 Migración `AddRecommendationFeedback` (`position`, `latency_ms`, `clicked_at` nulos) y columnas en `RecommendationLogOrmEntity`; verificar con `migration:run` y `migration:revert` en la base local
- [x] 2.2 `GetRecommendations`: posición 1..n y latencia con `performance.now()` en el registro, e `id` de cada fila en la respuesta; actualizar `get-recommendations.use-case.spec.ts` (misma latencia, posiciones en orden, ids en la respuesta) y verificar que pasa
- [x] 2.3 `declaresDistrict` en `VolunteerProfilePort` y su adaptador, y advertencia `UNKNOWN_DISTRICT_WARNING` cuando el perfil declara distrito y el catálogo no lo reconoce; prueba unitaria del caso de uso (con y sin distrito declarado) y e2e con un perfil con distrito inexistente

## 3. Clics

- [x] 3.1 Puerto `RecommendationFeedbackPort` (`markClicked`, `existsFor`) y caso de uso `MarkRecommendationClicked` (primer clic, repetido, ajena o inexistente); pruebas unitarias de los tres casos
- [x] 3.2 Adaptador TypeORM y `POST /recommendations/:id/click` con `@Roles('volunteer')` y validación de UUID; e2e que verifica 204, 204 repetido sin cambiar la fecha, 404 de otro voluntario, 400 con id inválido y 403 de gestor

## 4. Verificación

- [x] 4.1 `npm run lint`, `npm run build`, `npm test` y `npm run test:e2e` contra `oportunext_test` en verde
- [x] 4.2 Prueba manual en local: pedir recomendaciones, marcar un clic y ver `position`, `latency_ms` y `clicked_at` en la tabla `recommendations`

## Workflow follow-up

- Abrir el PR, esperar CI y fusionar; la migración se aplica sola al desplegar.
- Probar en el despliegue y archivar el change.

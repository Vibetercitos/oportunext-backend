# Proposal

## Why

La primera etapa del Matching IA (`add-matching`, ADR-018) ya recomienda en el despliegue, pero no sabemos si recomienda bien: los pesos se eligieron a criterio, no se registra qué hace el voluntario con lo recomendado y falta la latencia que pide RNF-09. El ADR-018 exige un conjunto de evaluación con *precision@k* antes de publicar cada versión de pesos y registrar el feedback implícito. Este change cierra esa etapa antes de sumar embeddings.

## What Changes

- **Conjunto de evaluación fuera de línea:** perfiles sintéticos frente a un catálogo fijo de convocatorias, con las relevantes marcadas a mano. Mide *precision@3* y *precision@5* del pipeline de dominio (puntaje y re-ranking) sin base de datos. Corre en CI: la prueba falla si la precisión baja del mínimo registrado. `npm run eval:matching` imprime el detalle por perfil.
- **Registro por petición:** cada fila de `recommendations` guarda un identificador de la petición, la posición en la lista y la latencia de la petición en milisegundos (RNF-09).
- **Clics:** la respuesta de `GET /recommendations` incluye el identificador de cada recomendación, y el nuevo `POST /recommendations/:id/click` marca que el voluntario la abrió. Solo el dueño de la recomendación puede marcarla, y marcarla dos veces no cambia nada.
- **Postulaciones atribuidas:** una postulación cuenta como venida de una recomendación si el mismo voluntario postuló a esa convocatoria dentro de los 14 días siguientes a que se le recomendó. Se calcula al consultar; el módulo de postulaciones no cambia.
- **Métricas para el administrador:** `GET /admin/recommendations/metrics?days=30` devuelve, por versión del modelo, recomendaciones servidas, clics, tasa de clics, postulaciones atribuidas y tasa de postulación. Sin datos personales.

## Capabilities

### New Capabilities

### Modified Capabilities
- `recomendaciones`: el registro suma petición, posición y latencia; se agregan los requisitos de clics, postulaciones atribuidas, métricas para el administrador y evaluación fuera de línea con *precision@k*.

## Impact

- Módulo `recommendation`: caso de uso de clic y de métricas, puerto de feedback y adaptador TypeORM; la respuesta de recomendaciones suma `id` por ítem (compatible: el frontend actual ignora el campo).
- Base de datos: migración que agrega `request_id`, `position`, `latency_ms` y `clicked_at` a `recommendations`, con índice para las métricas.
- API: `POST /recommendations/:id/click` (voluntario) y `GET /admin/recommendations/metrics` (administrador).
- Pruebas: conjunto de evaluación en `test/matching-eval/` y prueba de *precision@k* en la suite unitaria.
- Frontend: change hermano en oportunext-frontend que envía el clic al abrir una recomendación.
- Sin dependencias nuevas ni costo extra en Railway: unas filas más por recomendación servida.

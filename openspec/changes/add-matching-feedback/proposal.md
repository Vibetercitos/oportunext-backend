# Proposal

## Why

La primera etapa del Matching IA (`add-matching`, ADR-018) ya recomienda en el despliegue, pero le faltan tres cosas para funcionar y medirse bien: no hay forma de saber si recomienda bien (los pesos se eligieron a criterio y el ADR-018 exige *precision@k* antes de publicar cada versión), no guarda la latencia ni la posición (RNF-09), y si el distrito del perfil no coincide con el catálogo de ubicaciones deja de filtrar por distancia sin avisarle a nadie. Este change cierra esa etapa antes de sumar embeddings.

## What Changes

- **Conjunto de evaluación fuera de línea:** perfiles sintéticos frente a un catálogo fijo de convocatorias, con las relevantes marcadas a mano. Mide *precision@3* y *precision@5* del pipeline de dominio sin base de datos. Corre en CI y falla si la *precision@5* baja del mínimo registrado. `npm run eval:matching` imprime el detalle por perfil.
- **Posición y latencia:** cada fila de `recommendations` guarda su posición en la lista y la latencia de la petición en milisegundos (RNF-09).
- **Clics:** la respuesta de `GET /recommendations` incluye el identificador de cada recomendación, y el nuevo `POST /recommendations/:id/click` marca que el voluntario la abrió. Solo el dueño puede marcarla, y marcarla dos veces no cambia nada. Es el dato que no se puede reconstruir después.
- **Distrito no reconocido:** si el perfil tiene distrito pero no coincide con el catálogo, las recomendaciones avisan que no se pueden medir distancias y piden revisarlo en el perfil.
- **Fuera de este change (van con RF-11, junto con su pantalla):** postulaciones atribuidas a recomendaciones y métricas para el administrador. Se calculan con datos que ya se guardan, así que no se pierde nada por esperar.

## Capabilities

### New Capabilities

### Modified Capabilities
- `recomendaciones`: el registro suma posición y latencia; la explicación avisa el distrito no reconocido; se agregan los requisitos de clic y de evaluación fuera de línea con *precision@k*.

## Impact

- Módulo `recommendation`: caso de uso de clic con su puerto y adaptador TypeORM; la respuesta suma `id` por ítem (aditivo: el frontend actual lo ignora); el puerto de perfil expone si el perfil declara distrito.
- Base de datos: migración que agrega `position`, `latency_ms` y `clicked_at` a `recommendations`.
- API: `POST /recommendations/:id/click` (voluntario).
- Pruebas: conjunto de evaluación en `test/matching-eval/` dentro de la suite unitaria.
- Frontend: changes hermanos en oportunext-frontend para enviar el clic y para elegir la ubicación del perfil desde el catálogo.
- Sin dependencias nuevas ni costo extra en Railway.

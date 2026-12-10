# Propuesta: búsqueda semántica de convocatorias

## Why

El voluntario busca con sus propias palabras ("ayudar a niños"), y la convocatoria usa otras ("Mentoría escolar"). La búsqueda full-text actual (ADR-009) solo encuentra coincidencias de palabras, así que devuelve vacío o resultados pobres. Además, hoy ordena por fecha de publicación y no por relevancia.

Es la técnica 2 del documento [técnicas de IA sostenibles](https://github.com/Vibetercitos/oportunext-arquitectura/blob/main/docs/investigacion/tecnicas-de-ia-sostenibles.md). Usa el mismo modelo que la [prueba técnica de ONNX](https://github.com/Vibetercitos/oportunext-arquitectura/blob/main/docs/investigacion/prueba-tecnica-onnx-embeddings.md) y que la etapa 2, pendiente, del Matching IA (ADR-018).

## What Changes

- Cada convocatoria visible tiene un vector (embedding de 384 dimensiones, `multilingual-e5-small` cuantizado a 8 bits) que calcula un job fuera de la petición. Se recalcula solo si cambió su texto.
- Cuando la búsqueda trae texto (`q`), el resultado une dos rankings: el full-text (con `ts_rank_cd`) y el semántico (similitud coseno con el vector de la consulta). Se combinan con *Reciprocal Rank Fusion* (RRF) y se ordenan por relevancia.
- Los filtros, la visibilidad, "cerca de mí" y el calendario no cambian.
- Si el modelo no está disponible, la búsqueda vuelve a full-text sin fallar.
- Un conjunto de unas 40 búsquedas con sus resultados correctos y un script `npm run eval:search` miden MRR@10 de la búsqueda actual, de full-text con ranking y de la fusión. El CI falla si la fusión baja de un umbral.

## Capabilities

### Modified Capabilities

- `convocatorias/busqueda`: búsqueda por texto con significado y orden por relevancia.

## Impact

- **Base de datos:** extensión `vector` (pgvector 0.8.7, ya disponible en el Postgres de Railway) y una tabla `opportunity_embeddings`, con su migración.
- **Imagen Docker:** `node:24-alpine` → `node:24-slim`, porque ONNX Runtime para Node necesita glibc.
- **Dependencia nueva:** `@huggingface/transformers`, unos 474 MB en `node_modules`, más un modelo de 128 MB.
- **Costo (medido en Railway development):** de 0,4 a 0,65 GB más de RAM en el backend, es decir, **USD 4–7 al mes**. La CPU de las búsquedas cuesta centavos. Ver `design.md`, sección "Costo medido".
- **Arquitectura:** hace falta un ADR nuevo (ADR-025) en `oportunext-arquitectura`, porque el ADR-018 prohíbe ejecutar modelos durante la petición y la búsqueda semántica tiene que vectorizar la consulta en ese momento.
- **CI y local:** la imagen de Postgres pasa de `postgres:16-alpine` a `pgvector/pgvector:pg16`.
- **Frontend:** sin cambios de contrato. Opcionalmente, mostrar "Ordenado por relevancia".

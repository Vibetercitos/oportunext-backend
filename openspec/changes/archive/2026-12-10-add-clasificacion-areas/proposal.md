# Propuesta: clasificación automática de convocatorias por área académica

## Why

Las 480 convocatorias publicadas en producción son externas (becas, investigación, escuelas de verano) y ninguna tiene un tema: la ingesta les pone el tipo, pero no de qué tratan. Un estudiante no puede pedir "becas de salud" o "de ingeniería": los filtros de causa devuelven 0 resultados porque son de voluntariados, y buscar la palabra "salud" encuentra solo 30 títulos que la contienen.

Es la técnica 2 ("Ingesta + clasificación automática") del documento de técnicas de IA del grupo, y la única de las cinco en la que se entrena un modelo con datos etiquetados.

## What Changes

- Cada convocatoria externa visible tiene **hasta dos áreas académicas** de la clasificación OCDE (6 áreas), o **"Cualquier área"** cuando el programa está abierto a todas, o queda **sin clasificar** si el modelo no está seguro.
- Un **clasificador supervisado** (regresión logística uno contra el resto, sobre n-gramas del título y la institución) asigna el área. Se entrena fuera de producción con las convocatorias reales etiquetadas a mano. Lo que se versiona en el repo es solo el modelo exportado a JSON, y la predicción se hace en TypeScript.
- Un **job del API** clasifica las convocatorias externas visibles al arrancar y cada cierto tiempo, fuera de la petición. Cuando cambia la versión del modelo o el título, vuelve a clasificar. La ingesta no cambia.
- La búsqueda pública acepta el filtro **`field`**. Las convocatorias de "Cualquier área" aparecen en todos los filtros de área. El resumen y el detalle incluyen `fields`.
- El administrador ve una **cola de revisión** (sin clasificar o con confianza baja) y puede **corregir el área**. Una corrección manual nunca la cambia el job.
- **Evaluación:** el conjunto etiquetado, una línea base de palabras clave, F1 macro y micro y `npm run eval:fields`. El CI falla si el F1 macro del modelo baja de un umbral.

## Capabilities

### New Capabilities

- `convocatorias/clasificacion-por-area`: qué área tiene cada convocatoria externa, cómo se asigna y se corrige, y la calidad mínima del clasificador.

### Modified Capabilities

- `convocatorias/busqueda`: se agrega el filtro por área académica y el área en el resumen y el detalle. Es un requisito nuevo; no modifica "Búsqueda por texto y filtros", que también cambia en `add-busqueda-semantica`, pendiente de archivar.

## Impact

- **Base de datos:** una migración con columnas nuevas en `opportunities`. Aceptan vacío, así que las filas existentes no cambian hasta que corre el job.
- **API:** el parámetro `field` en `GET /opportunities`, el campo `fields` en el resumen y el detalle, y dos endpoints de administración (cola de revisión y corrección). No rompe contratos.
- **Dependencias:** ninguna en producción. Solo en desarrollo:
  - el entrenamiento usa Python con scikit-learn en `ml/field-classifier/`;
  - el etiquetado asistido usa la API de Gemini, con la clave en `~/.config/oportunext/gemini.env`.

  Nada de esto entra a la imagen Docker ni al CI.
- **Costo:** ninguno. El modelo es un archivo JSON y predecir son productos punto.
- **Arquitectura:** hace falta un ADR nuevo (ADR-026) en `oportunext-arquitectura`: un modelo entrenado fuera de línea y versionado como datos, y la predicción en un job. Cumple "ningún modelo en la petición" (ADR-018).
- **Glosario de `CLAUDE.md`:** "área académica" → `field`. No se usa `area` porque `SearchCriteria.area` ya es el área geográfica del INEI.
- **Etiquetado híbrido:**
  - Las 480 las etiquetan tres etiquetadores independientes:
    - un subagente de Claude con contexto aislado;
    - Gemini por API, con versión fija y temperatura 0;
    - las reglas de palabras clave.
  - Una persona (Shamir) etiqueta a ciegas, sin ver las sugerencias, el piloto (50) y el conjunto de prueba (~96).
  - La misma persona resuelve los desacuerdos de los agentes, revisa una muestra al azar de lo aceptado y aprueba el modelo.
  - La ficha del conjunto de datos lo declara así.
- **Frontend (otro cambio, en `oportunext-frontend`):** chips de Área, el área en la tarjeta y el detalle, las causas solo al filtrar voluntariados, la pantalla de revisión del admin y el texto del tour.

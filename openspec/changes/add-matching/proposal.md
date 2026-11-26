# Proposal

## Why

El Matching IA es la propuesta de valor del producto (DA-11, RF-03): en lugar de recorrer el catálogo, el voluntario recibe las convocatorias que mejor se ajustan a su perfil, con el porqué de cada una. El ADR-018 decidió hacerlo sin LLM, con un recomendador basado en contenido y modelos propios. Este change implementa la **primera etapa** de ese recomendador: sin embeddings, solo con TypeScript y los datos estructurados que ya existen.

## What Changes

- Nuevo módulo `recommendation` (hexagonal, ADR-005) con el endpoint `GET /recommendations` para voluntarios.
- Pipeline del ADR-018, primera etapa:
  1. **Candidatas:** convocatorias visibles (publicadas, vigentes y de organizaciones activas). Las presenciales e híbridas solo si están a 50 km o menos del distrito del perfil; las virtuales, siempre.
  2. **Puntaje por contenido (0–100):** similitud TF-IDF entre las habilidades del perfil y las de la convocatoria, más coincidencias estructuradas (intereses y categoría, disponibilidad y horario, distancia), con pesos versionados.
  3. **Re-ranking:** umbral mínimo y como máximo 2 convocatorias por organización.
  4. **Explicaciones por plantilla:** razones y advertencias armadas con los componentes que pesaron en el puntaje.
- Cada recomendación servida se guarda en la tabla nueva `recommendations` con la versión del modelo y el puntaje por componente (RNF-08, RNF-09).
- Los embeddings (segunda etapa) quedan fuera: la prueba técnica de ONNX mostró que son viables con `node:24-slim`, pero cuestan unos 450 MB de RAM, y se suman en un change aparte.

## Capabilities

### New Capabilities
- `recomendaciones`: recomendaciones personalizadas y explicables para el voluntario.

### Modified Capabilities

## Impact

- Backend: módulo nuevo `recommendation`; el módulo `opportunity` exporta un puerto público de lectura de candidatas (`OpportunityCatalogPort`); se reutiliza el puerto de perfiles ya exportado.
- Base de datos: migración con la tabla `recommendations`.
- API: `GET /recommendations` (solo voluntarios).
- Frontend: sección "Recomendadas para ti" en la búsqueda (change hermano en oportunext-frontend).
- Sin servicios externos ni costo por uso. No cambia la imagen Docker.
- Los intereses del perfil se guardan en español (`educacion`, `medio_ambiente`…) y las categorías de las convocatorias en inglés (`education`, `environment`…): el módulo los traduce con una tabla fija.

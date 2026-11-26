# Design

## Contexto

El ADR-018 define un recomendador basado en contenido en cinco pasos; los embeddings (paso 3) quedan para una segunda etapa. El perfil del voluntario tiene habilidades (catálogo o texto libre), intereses (5 causas), disponibilidad y distrito. La convocatoria tiene categoría, habilidades, modalidad, franjas horarias (`timeSlots`), coordenadas y organización. La búsqueda ya resuelve qué convocatorias son visibles y su distancia al distrito del perfil.

## Decisiones

### 1. Módulo `recommendation`

```
recommendation/
  domain/          ContentScorer, MatchRanker, ExplanationBuilder (TypeScript puro)
  application/     GetRecommendations, puertos VolunteerProfilePort, CandidatesPort, RecommendationLogPort
  infrastructure/  adaptadores hacia profile y opportunity, repositorio TypeORM, controlador HTTP
```

El dominio no conoce Nest, TypeORM ni otros módulos, y se prueba sin infraestructura.

### 2. Candidatas

`OpportunityCatalogPort` (público, exportado por `opportunity`) devuelve las convocatorias visibles hoy con su distancia al distrito del perfil, reutilizando la consulta de búsqueda. Filtros duros:

- Visible: publicada, vigente y de una organización activa.
- Presencial o híbrida a más de 50 km del distrito del perfil: se descarta. Si el perfil no tiene distrito, no se filtra por distancia.
- Las virtuales siempre pasan.
- Las convocatorias a las que el voluntario ya postuló se descartan.

**Diferencia con el ADR-018:** el horario incompatible no descarta, resta puntaje y genera una advertencia. El perfil guarda una sola disponibilidad y el voluntario puede ajustar su horario; además, con un catálogo chico, descartar por horario dejaría la lista casi vacía.

**Peso del horario (20 %), evaluado con un caso:** voluntaria disponible los fines de semana, con "Tutoría" e interés en Educación, y cuatro convocatorias a 6 km:

| Peso del horario | Coincide en todo | Falla solo el horario | Falla solo la causa | Solo coincide la causa y el horario |
|---|---|---|---|---|
| 15 % | 98 | 83 | 73 | 53 |
| **20 %** | 98 | 78 | 75 | 56 |
| 25 % | 98 | 73 | 78 | 58 |

Con 20 %, fallar el horario pesa como fallar la causa, y la convocatoria sigue muy por encima de una que solo coincide en lo superficial.

### 3. Puntaje (versión `content-v1`)

Cada componente vale de 0 a 1; el puntaje es la suma ponderada × 100.

| Componente | Peso | Cálculo |
|---|---|---|
| Habilidades | 0,42 | Similitud coseno TF-IDF entre las habilidades del perfil y las de la convocatoria. Tokens en minúsculas y sin tildes; el IDF se calcula sobre las candidatas |
| Causa | 0,23 | 1 si la categoría está entre los intereses del perfil |
| Horario | 0,20 | 1 si la disponibilidad es `flexible` o comparte una franja; 0,5 si la convocatoria no indica franjas; 0 si no coinciden |
| Distancia | 0,15 | Virtual: 0,7. Presencial o híbrida: `1 − km/50`. Sin distrito en el perfil: 0,5 |

Traducción de intereses a categorías: `educacion→education`, `medio_ambiente→environment`, `salud→health`, `cultura→culture`, `alimentacion→food`.

### 4. Re-ranking

- Se descartan las de puntaje menor a 20.
- Como máximo 2 por organización (MMR simplificado).
- Se devuelven hasta 10, de mayor a menor puntaje.

### 5. Explicaciones

**Razones**, según lo que aportó cada componente:
- "Coincide en Tutoría y Enseñanza."
- "Es de Educación, una causa que te interesa."
- "Es los fines de semana, cuando tienes disponibilidad."
- "Está a 3 km de tu distrito." o "Es virtual."

**Advertencias:**
- "El horario no coincide con tu disponibilidad."
- "Pide habilidades que no están en tu perfil: Primeros auxilios."
- Si el perfil está incompleto, una advertencia general en la respuesta.

### 6. Registro (trazabilidad)

Tabla `recommendations`: `id`, `volunteer_id`, `opportunity_id`, `score`, `components` (jsonb con los cuatro valores), `model_version`, `created_at`. Se escribe una fila por recomendación servida. El feedback implícito (clics y postulaciones que vienen de una recomendación) queda para después.

### 7. Rendimiento

Todo se calcula en la petición, sin modelos que cargar: TF-IDF sobre las candidatas (decenas o cientos) toma milisegundos. No hay caché en esta etapa.

## Contrato de la API

`GET /recommendations` (rol `volunteer`)

```json
{
  "modelVersion": "content-v1",
  "profileComplete": true,
  "warnings": [],
  "items": [
    {
      "opportunity": { "id": "…", "title": "…", "category": "education", "modality": "in_person", "timeSlots": ["weekends"], "startDate": "2026-12-01", "endDate": "2027-02-28", "organization": { "id": "…", "name": "…" }, "place": { "district": "…", "province": "…", "department": "…" }, "distanceKm": 3.2, "coverUrl": null },
      "score": 82,
      "reasons": ["Coincide en Tutoría.", "Es de Educación, una causa que te interesa."],
      "warnings": []
    }
  ]
}
```

| Caso | Respuesta |
|---|---|
| Voluntario sin perfil | 200 con `items: []`, `profileComplete: false` y una advertencia |
| Otro rol | 403 |
| Sin sesión | 401 |

## Riesgos

- Con pocas convocatorias, las recomendaciones se parecen al catálogo completo; el valor crece con el catálogo.
- La calidad depende de cómo escriban las habilidades. La normalización con ESCO (técnica 3) y los embeddings lo mejoran después.
- Los pesos son una primera versión. El conjunto de evaluación etiquetado (*precision@k*) servirá para ajustarlos y versionarlos.

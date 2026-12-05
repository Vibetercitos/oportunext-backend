# Propuesta: más fechas de cierre desde las fuentes oficiales

## Why

El calendario de cierres necesita fechas, y la ingesta casi no las tenía: solo 3 de los 84 programas del DAAD y ninguna convocatoria del PRONABEC. Las fuentes sí las publican, en otros lugares.

## What Changes

- **PRONABEC:** la ingesta lee la página de cada campaña y toma el cierre de la fase de postulación de su «Cronograma» (p. ej. «del 30/10/2026 al 13/11/2026»). Si una campaña ya cerró, deja de mostrarse como vigente. Si su página falla, la campaña se publica igual, sin cierre.
- **DAAD:** además de la fecha publicada para Perú que no pasó, usa las fechas anuales del texto general («31 July of each year»). Si todas las fechas para Perú ya pasaron, estima la misma fecha un año después: el DAAD indica que los plazos suelen repetirse en el mismo periodo y los actualiza una vez al año.
- Nueva columna `deadline_estimated`: marca los cierres estimados para que la SPA los muestre como «estimado». La búsqueda la expone como `deadlineEstimated`.
- Erasmus Mundus no publica cierres en su catálogo: sin cambios.

## Impact

- Migración aditiva. Una petición más por campaña del PRONABEC (unas 5 al día), con el mismo fetcher cortés.

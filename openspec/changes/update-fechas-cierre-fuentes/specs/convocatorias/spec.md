# Delta de especificación: convocatorias

## ADDED Requirements

### Requirement: Fechas de cierre de las fuentes oficiales
La ingesta SHALL obtener la fecha de cierre que cada fuente publica: el fin de la fase de postulación del cronograma de cada campaña del PRONABEC y, en el DAAD, la próxima fecha publicada para Perú o la fecha anual de su texto general. Cuando el DAAD solo publique fechas ya pasadas para Perú, la ingesta SHALL estimar la misma fecha un año después y SHALL marcarla como estimada. La búsqueda SHALL indicar si el cierre es estimado.

#### Scenario: Campaña del PRONABEC con cronograma
- **WHEN** el cronograma dice «Fase de postulación: del 30/10/2026 al 13/12/2026»
- **THEN** la convocatoria cierra el 13/12/2026 y su cierre no es estimado

#### Scenario: Programa del DAAD con la fecha del ciclo anterior
- **WHEN** la única fecha para Perú es 15.10.2026 y hoy es 5/12/2026
- **THEN** el cierre es el 15/10/2027, marcado como estimado

#### Scenario: Sin fecha publicada
- **WHEN** la fuente no publica ninguna fecha de cierre
- **THEN** la oportunidad queda sin cierre y sigue visible en la lista

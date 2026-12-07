# Delta de especificación: convocatorias

## ADDED Requirements

### Requirement: Becas de la Fundación Carolina
La ingesta SHALL publicar como oportunidades externas los programas de la convocatoria de becas de la Fundación Carolina, con su enlace oficial, su institución y su nivel. SHALL omitir los programas exclusivos para otras nacionalidades. El cierre SHALL ser el que publica la convocatoria vigente para su modalidad; si ya pasó, SHALL estimarse la misma fecha al año siguiente y SHALL marcarse como estimado.

#### Scenario: Máster con la convocatoria cerrada
- **WHEN** la convocatoria 2026-2027 cerró el 2 de marzo de 2026 y hoy es 7/12/2026
- **THEN** cada máster aparece con cierre estimado el 2/3/2027

#### Scenario: Programa para otra nacionalidad
- **WHEN** un programa es exclusivo para profesorado brasileño
- **THEN** no se publica

### Requirement: Concursos de PROCIENCIA
La ingesta SHALL publicar los concursos abiertos de PROCIENCIA con su enlace oficial y la fecha de cierre que publican.

#### Scenario: Concurso con fecha de cierre
- **WHEN** un concurso abierto dice «Fecha de cierre: Jueves, 08 de octubre de 2026»
- **THEN** la oportunidad cierra el 8/10/2026 y su cierre no es estimado

### Requirement: Reintento ante fallas momentáneas
Cuando una página de una fuente responde 5xx o 429, o no responde, la ingesta SHALL reintentar una vez tras una pausa antes de dar la fuente por fallida.

#### Scenario: Una página falla una vez
- **WHEN** la página 3 del catálogo responde 503 y al reintentar responde 200
- **THEN** la fuente se sincroniza completa

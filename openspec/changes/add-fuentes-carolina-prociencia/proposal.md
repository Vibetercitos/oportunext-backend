# Nuevas fuentes oficiales: Fundación Carolina y PROCIENCIA

## Por qué
El catálogo externo depende de tres fuentes: DAAD, Erasmus Mundus y PRONABEC. Faltan dos fuentes oficiales con muchas oportunidades para estudiantes y profesionales peruanos:
- **Fundación Carolina:** unos 200 programas de becas de posgrado, doctorado, estancias de investigación y estudios institucionales en España, para Iberoamérica.
- **PROCIENCIA (CONCYTEC):** los concursos de investigación, pasantías y movilidad que financia el Estado peruano, con su fecha de cierre exacta.

Además, una caída momentánea de una página hacía fallar toda la fuente en esa corrida (le pasó al Erasmus Mundus en producción).

## Qué cambia
- **Fuente `fundacion-carolina`:**
  - Qué lee: los programas de la plataforma oficial de becas (`gestion.fundacioncarolina.es/programas`), cada uno con su título, institución, modalidad y enlace oficial.
  - Qué omite: los programas exclusivos para otras nacionalidades (profesorado brasileño o paraguayo, mexicanos).
  - Cierre: sale del párrafo «Plazos» de la página de la convocatoria vigente; uno para posgrado y estudios institucionales, otro para doctorado y movilidad. Si ya pasó, se estima la misma fecha al año siguiente y se marca como estimada.
- **Fuente `prociencia`:** los concursos de la categoría «abiertas» de PROCIENCIA (su API pública de WordPress), con el cierre que publican («Fecha de cierre: …»).
- **Lector cortés:** reintenta una vez, tras una pausa, cuando una página responde 5xx, 429 o no responde. Sigue respetando robots.txt y el límite por host.

## Fuera de alcance
- No se descargan imágenes ni bases en PDF.
- No se copian textos de terceros: el resumen lo escribe oXtunity.

# Delta de especificación: convocatorias

## ADDED Requirements

### Requirement: Tipo y origen de las convocatorias
Toda convocatoria SHALL tener un tipo (`volunteering`, `scholarship`, `fellowship`, `internship`, `summer_school`, `exchange`, `research`, `event`, `competition`, `leadership`) y un origen. Las publicadas por una organización registrada SHALL ser `native` y conservar sus reglas actuales; las de otras instituciones SHALL ser `external` y SHALL tener institución, enlace oficial, fuente y clave en la fuente, sin organización registrada.

#### Scenario: Convocatorias existentes
- **WHEN** se aplica la migración
- **THEN** las convocatorias existentes quedan como `native` de tipo `volunteering`, sin cambios en su comportamiento

#### Scenario: Externa incompleta
- **WHEN** se intenta guardar una convocatoria `external` sin institución, enlace oficial o fuente
- **THEN** la base de datos la rechaza

### Requirement: Convocatorias externas en la búsqueda
La búsqueda pública SHALL incluir las convocatorias externas publicadas cuyo plazo no venció o que no publican plazo, con su tipo, institución, enlace oficial, financiamiento, destino, niveles de estudio y a quién está dirigida, y `organization` nulo. SHALL permitir filtrar por uno o varios tipos. Las convocatorias externas SHALL NOT admitir postulación en oXtunity ni entrar en las recomendaciones.

#### Scenario: Filtrar becas
- **WHEN** un visitante busca con `type=scholarship`
- **THEN** recibe solo becas, nativas o externas, vigentes

#### Scenario: Postular a una externa
- **WHEN** un voluntario intenta postular en oXtunity a una convocatoria externa
- **THEN** la API la trata como no disponible para postulación

### Requirement: Ingesta diaria desde fuentes oficiales
Un proceso diario SHALL leer cada fuente oficial configurada (DAAD, Erasmus Mundus, PRONABEC), normalizar sus oportunidades y sincronizarlas por fuente y clave: crear las nuevas, actualizar las existentes y retirar las que la fuente ya no publica, y volver a publicar las retiradas por ese motivo si reaparecen. SHALL respetar `robots.txt`, identificarse con un `User-Agent` con contacto y hacer como máximo una petición por segundo por dominio. SHALL guardar solo datos fácticos y un resumen escrito por oXtunity, nunca datos personales.

#### Scenario: Fuente caída o vacía
- **WHEN** una fuente falla o no devuelve oportunidades
- **THEN** su catálogo queda como estaba y las demás fuentes se sincronizan igual

#### Scenario: Oportunidad que desaparece
- **WHEN** una oportunidad ya no aparece en su fuente
- **THEN** se da de baja con el motivo «Ya no aparece en la fuente oficial.» y deja de verse en la búsqueda

#### Scenario: Baja por denuncia
- **WHEN** un administrador dio de baja una convocatoria externa por otro motivo
- **THEN** la ingesta actualiza sus datos pero no la vuelve a publicar

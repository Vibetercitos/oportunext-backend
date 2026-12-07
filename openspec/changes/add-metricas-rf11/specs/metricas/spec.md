# Spec Delta

## ADDED Requirements

### Requirement: Registro de vistas del detalle
El sistema SHALL registrar una vista cuando el cliente confirme que mostró correctamente el detalle de una oportunidad visible. SHALL contar cada apertura, incluso una recarga, y SHALL deduplicar el reintento del mismo evento.

#### Scenario: Primera apertura y recarga
- **WHEN** un visitante muestra dos veces el detalle y envía dos identificadores de evento diferentes
- **THEN** se registran dos vistas y un visitante único estimado dentro de la vigencia de su identificador de navegador

#### Scenario: Reintento del mismo evento
- **WHEN** el cliente reenvía el mismo identificador de evento
- **THEN** el sistema conserva una sola vista

#### Scenario: Detalle no disponible
- **WHEN** el detalle no se muestra porque la oportunidad no está visible
- **THEN** no se registra ninguna vista

### Requirement: Visitante único estimado
El sistema SHALL recibir un identificador aleatorio opaco de navegador con vigencia fija de 30 días para estimar visitantes únicos, sin usar la IP como identificador ni guardar el valor crudo del identificador en la tabla de vistas.

#### Scenario: Visitante sin sesión
- **WHEN** un visitante sin sesión abre varias veces el detalle durante la vigencia del identificador
- **THEN** sus aperturas suman varias vistas y un único visitante estimado para esa oportunidad y rango

#### Scenario: Identificador vencido
- **WHEN** el navegador vuelve después del vencimiento de 30 días
- **THEN** recibe un identificador nuevo y puede contarse de nuevo como visitante único estimado

### Requirement: Salida a oportunidad externa
El sistema SHALL registrar los clics en el enlace oficial de una oportunidad externa como eventos separados de las vistas y de las postulaciones internas, con identificador de evento idempotente.

#### Scenario: Clic al sitio oficial
- **WHEN** el cliente registra una salida de una oportunidad externa visible
- **THEN** el contador de salidas de esa oportunidad aumenta una vez

#### Scenario: Convocatoria nativa
- **WHEN** el cliente intenta registrar una salida oficial para una convocatoria nativa
- **THEN** el sistema rechaza el evento y no cambia los contadores

### Requirement: Reporte del gestor
El sistema SHALL permitir que el gestor consulte métricas de su propia organización por un rango de fechas y SHALL impedirle consultar datos de otra organización.

#### Scenario: Gestor autorizado
- **WHEN** un gestor consulta sus métricas
- **THEN** recibe solamente convocatorias nativas de su organización y sus postulaciones, vistas, aceptación, retiro y demanda declarada

#### Scenario: Gestor ajeno
- **WHEN** un gestor intenta consultar métricas de otra organización
- **THEN** el sistema deniega el acceso sin revelar sus datos

### Requirement: Reporte del administrador
El sistema SHALL permitir que el administrador consulte métricas globales y por organización, con oportunidades nativas y externas separadas.

#### Scenario: Totales globales
- **WHEN** el administrador consulta un rango
- **THEN** recibe los seis grupos de RF-11 y segmentos separados para oportunidades nativas y externas

#### Scenario: Oportunidades externas
- **WHEN** el administrador consulta el segmento externo
- **THEN** recibe vistas, visitantes únicos estimados y salidas al sitio oficial, sin tasas de postulación interna

### Requirement: Fórmulas y cobertura de los reportes
El sistema SHALL aplicar las fórmulas de `design.md`, interpretar los días en `America/Lima`, devolver numerador y denominador de cada tasa, usar `null` cuando el denominador sea cero e informar desde cuándo hay medición para cada familia de eventos.

#### Scenario: Cohorte de postulaciones
- **WHEN** una postulación fue creada dentro del rango y después pasó de enviada a aceptada
- **THEN** permanece en el total de enviadas y aumenta el numerador de aceptación de ese rango histórico

#### Scenario: Retiro posterior
- **WHEN** una postulación creada en el rango se retira después del rango
- **THEN** permanece en enviadas y aumenta la tasa de retiro de esa cohorte

#### Scenario: Sin denominador
- **WHEN** no hay postulaciones resueltas en el rango
- **THEN** la tasa de aceptación es `null`, no cero

#### Scenario: Antes del inicio de medición
- **WHEN** se pide un rango anterior a la captura de vistas
- **THEN** el reporte señala que no había medición de vistas y no presenta un cero como dato observado

### Requirement: Demanda declarada
El sistema SHALL contar causas y habilidades de convocatorias nativas publicadas dentro del rango, usando sus campos actuales; SHALL NOT usar datos personales de postulantes para este indicador.

#### Scenario: Una convocatoria con varias habilidades
- **WHEN** una convocatoria nativa publicada en el rango pide dos habilidades
- **THEN** aporta una unidad a su causa y una unidad a cada habilidad normalizada

### Requirement: Embudo de efectividad del matching
El sistema SHALL mostrar para las recomendaciones servidas en el rango las impresiones, primeros clics, postulaciones atribuidas y aceptaciones actuales de esas postulaciones, con sus tasas y denominadores. SHALL contar cada postulación atribuida una sola vez.

#### Scenario: Recomendación que termina en aceptación
- **WHEN** el voluntario abre una recomendación propia, postula directamente a esa convocatoria y luego es aceptado
- **THEN** la cohorte de esa recomendación suma una impresión, un clic, una postulación atribuida y una aceptación atribuida

#### Scenario: Postulación desde búsqueda
- **WHEN** el voluntario postula desde la búsqueda aunque haya visto antes la misma oportunidad recomendada
- **THEN** la postulación no se atribuye al matching

### Requirement: Protección de desgloses personales
El sistema SHALL devolver solo agregados y SHALL suprimir cualquier desglose por características de voluntarios cuya celda represente menos de cinco personas.

#### Scenario: Grupo pequeño
- **WHEN** un desglose por una característica de voluntarios produce una celda de cuatro personas
- **THEN** el reporte oculta esa celda y no devuelve identificadores personales

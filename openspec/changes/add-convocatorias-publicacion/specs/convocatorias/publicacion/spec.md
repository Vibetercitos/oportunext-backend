# Spec Delta

## Purpose

Permitir que un gestor de organización piloto publique convocatorias de voluntariado con su ubicación, y sostener su ciclo de vida (publicada, cerrada/vencida, dada de baja).

## ADDED Requirements

### Requirement: Publicar una convocatoria
El sistema SHALL permitir que un usuario con rol `gestor` registre una convocatoria con título, descripción, requisitos, área, modalidad, horario, fechas, cupos y perfil buscado, y la publique de forma visible al instante para los voluntarios.

#### Scenario: Publicación exitosa
- **WHEN** un gestor completa los datos obligatorios de una convocatoria y confirma la publicación
- **THEN** el sistema la guarda en estado *publicada* y queda visible de inmediato

#### Scenario: Datos obligatorios incompletos
- **WHEN** un gestor intenta publicar sin alguno de los datos obligatorios
- **THEN** el sistema rechaza la publicación

### Requirement: Ubicación geocodificada para convocatorias presenciales o híbridas
El sistema SHALL geocodificar la dirección que el gestor escribe para una convocatoria presencial o híbrida, y SHALL permitir que el gestor confirme o ajuste el marcador antes de publicar.

#### Scenario: Dirección geocodificada
- **WHEN** el gestor escribe la dirección de una convocatoria presencial
- **THEN** el sistema devuelve sus coordenadas para mostrarlas en el mapa, sin bloquear la publicación si el gestor ajusta el marcador manualmente

#### Scenario: Convocatoria virtual sin ubicación
- **WHEN** el gestor marca la convocatoria como virtual
- **THEN** el sistema no exige ni geocodifica una dirección

### Requirement: Una convocatoria pertenece a la organización del gestor que la publica
El sistema SHALL asociar cada convocatoria a la organización del gestor que la publicó, y SHALL permitir que ese gestor la edite mientras está publicada.

#### Scenario: Gestor edita su propia convocatoria
- **WHEN** un gestor edita una convocatoria de su propia organización
- **THEN** el sistema guarda los cambios

#### Scenario: Gestor intenta editar una convocatoria de otra organización
- **WHEN** un gestor intenta editar una convocatoria que no pertenece a su organización
- **THEN** el sistema deniega el acceso

### Requirement: Cierre automático por vencimiento
El sistema SHALL dejar de mostrar una convocatoria en búsqueda, mapa y "cerca de mí" una vez pasada su fecha de cierre, sin que el gestor tenga que cerrarla manualmente.

#### Scenario: Convocatoria vencida
- **WHEN** la fecha de cierre de una convocatoria publicada ya pasó
- **THEN** el sistema deja de incluirla en los resultados de búsqueda, mapa y "cerca de mí"

### Requirement: Baja de una convocatoria
El sistema SHALL permitir dar de baja una convocatoria publicada, dejándola fuera de la búsqueda, el mapa y "cerca de mí", y SHALL registrar el motivo para que el gestor lo vea. La baja puede originarse en una denuncia confirmada (capability `moderacion`) o en una acción directa del administrador desde el panel de administración (también capability `moderacion`).

#### Scenario: Convocatoria dada de baja
- **WHEN** una convocatoria pasa a estado *dada de baja*, por el motivo que sea
- **THEN** el sistema deja de mostrarla en búsqueda, mapa y "cerca de mí", y el gestor ve el motivo registrado

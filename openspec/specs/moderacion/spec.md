# moderacion Specification

## Purpose
Dejar que la comunidad reporte convocatorias sospechosas y que el administrador las revise y resuelva, o actúe directamente sobre una convocatoria sin esperar una denuncia.

## Requirements

### Requirement: Denunciar una convocatoria
El sistema SHALL permitir que un voluntario con sesión iniciada denuncie una convocatoria indicando un motivo (información falsa o engañosa, cobro de dinero al voluntario, contenido inapropiado, convocatoria ya no vigente, u otro con comentario), y SHALL impedir que el mismo voluntario denuncie la misma convocatoria más de una vez.

#### Scenario: Denuncia exitosa
- **WHEN** un voluntario denuncia una convocatoria con un motivo válido
- **THEN** el sistema crea la denuncia en estado *pendiente*

#### Scenario: Denuncia repetida
- **WHEN** un voluntario intenta denunciar una convocatoria que ya denunció antes
- **THEN** el sistema lo impide

### Requirement: Las denuncias no ocultan la convocatoria
El sistema SHALL mantener visible una convocatoria denunciada, sin importar cuántas denuncias pendientes acumule, hasta que el administrador confirme una denuncia o la dé de baja directamente.

#### Scenario: Varias denuncias pendientes
- **WHEN** una convocatoria publicada acumula 3 o más denuncias pendientes
- **THEN** sigue apareciendo en la búsqueda, el mapa y "cerca de mí" hasta que el administrador la resuelva

### Requirement: Revisión de denuncias por el administrador
El sistema SHALL mostrar al administrador las denuncias pendientes agrupadas por convocatoria, con la cantidad y los motivos, sin exponer quién las hizo.

#### Scenario: Ver denuncias pendientes
- **WHEN** el administrador abre la bandeja de denuncias
- **THEN** el sistema le muestra las convocatorias con denuncias pendientes, agrupadas, con motivos y cantidad, sin identificar a quién denunció

### Requirement: Resolución de una denuncia
El sistema SHALL permitir que el administrador desestime una denuncia (la convocatoria sigue publicada) o la confirme (la convocatoria pasa a *dada de baja*, con el motivo visible para el gestor).

#### Scenario: Denuncia desestimada
- **WHEN** el administrador desestima una denuncia
- **THEN** la convocatoria sigue publicada

#### Scenario: Denuncia confirmada
- **WHEN** el administrador confirma una denuncia
- **THEN** la convocatoria pasa a *dada de baja* y el gestor ve el motivo

### Requirement: Baja directa de una convocatoria por el administrador
El sistema SHALL permitir que el administrador dé de baja una convocatoria directamente, sin que exista una denuncia, y SHALL registrar que la baja fue iniciativa del administrador, no la resolución de una denuncia.

#### Scenario: Baja directa
- **WHEN** el administrador da de baja una convocatoria desde el panel de administración sin que exista una denuncia
- **THEN** el sistema la pasa a *dada de baja*, con el motivo visible para el gestor, y registra que la baja fue iniciativa del administrador

### Requirement: Contexto de convocatorias denunciadas para administración
El sistema SHALL incluir estado, organización, ubicación y fecha de publicación disponibles al listar convocatorias con denuncias pendientes. No SHALL incluir identidad de quien denunció.

#### Scenario: Convocatoria con denuncia pendiente
- **WHEN** el administrador consulta la bandeja de denuncias
- **THEN** cada grupo muestra su contexto público real y sus motivos pendientes

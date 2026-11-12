# auditoria Specification

## Purpose
Registrar y consultar las acciones relevantes para seguridad, privacidad y administración del MVP 1.

## Requirements

### Requirement: Registrar acciones auditables
El sistema SHALL guardar un evento con actor, acción, recurso, resultado y fecha al activar o desactivar usuarios u organizaciones, resolver denuncias, dar de baja convocatorias y acceder o intentar acceder a un CV.

#### Scenario: Acción administrativa
- **WHEN** el administrador activa o desactiva una cuenta u organización
- **THEN** el sistema registra quién actuó, el recurso, el resultado y cuándo ocurrió

#### Scenario: Resolución o baja
- **WHEN** el administrador resuelve una denuncia o da de baja una convocatoria
- **THEN** el sistema registra el hecho y su motivo mediante `AuditLogPort`

#### Scenario: Acceso a CV
- **WHEN** un gestor obtiene una URL firmada para ver el CV de un postulante autorizado
- **THEN** el sistema registra el acceso sin guardar la URL ni el contenido del CV

#### Scenario: Acceso a perfil de postulante
- **WHEN** un gestor lista perfiles de postulantes de su propia convocatoria
- **THEN** el sistema registra el acceso a cada perfil, y registra la denegación si intenta listar perfiles de una convocatoria ajena

#### Scenario: Acceso denegado
- **WHEN** se deniega el acceso a un CV o a una acción protegida
- **THEN** el sistema registra el intento y su resultado sin incluir credenciales ni datos sensibles

### Requirement: Consultar auditoría de usuario
El sistema SHALL permitir solo al administrador consultar los eventos relacionados con un usuario, paginados y ordenados del más reciente al más antiguo.

#### Scenario: Ver historial en detalle de usuario
- **WHEN** el administrador abre el registro de auditoría de un usuario
- **THEN** recibe las acciones hechas por ese usuario o sobre él, con fecha, recurso y resultado

### Requirement: Mostrar eventos en consola
El sistema SHALL emitir en la salida estándar una línea estructurada por cada evento guardado, sin CVs, URLs firmadas, tokens, contraseñas ni metadatos sensibles.

#### Scenario: Registro visible en consola
- **WHEN** se guarda un evento auditable
- **THEN** aparece una línea JSON con identificador, acción, recurso, resultado, actor y fecha

# Delta de especificación: onboarding

## Purpose

Proveer un estado persistente para la guía de primeros pasos de voluntarios y gestores, que pueda consultarse y retomarse desde distintas sesiones de la misma cuenta.

## ADDED Requirements

### Requirement: Acceso al estado propio de onboarding
La API SHALL permitir consultar y actualizar la guía propia únicamente a voluntarios y gestores elegibles. SHALL determinar su alcance desde la sesión y verificar el estado vigente de la cuenta y, para gestores, su afiliación a una organización activa. La consulta SHALL NOT iniciar la guía ni consumir la bienvenida.

#### Scenario: Acceso fuera del recorrido
- **WHEN** se consulta la guía sin sesión, con rol administrador o desde una cuenta u organización inhabilitada
- **THEN** la API rechaza el acceso sin crear ni devolver progreso

#### Scenario: Alcance por cuenta y organización
- **WHEN** dos gestores de la misma organización consultan su guía o un gestor pasa a otra organización
- **THEN** las acciones personales quedan separadas por cuenta y organización, aunque los gestores de una misma organización puedan compartir el hito de convocatoria

### Requirement: Reserva única de la bienvenida
La API SHALL ofrecer la reserva de bienvenida a cuentas elegibles creadas a partir del corte configurado y SHALL confirmarla a una sola solicitud, incluso bajo concurrencia. Las cuentas anteriores al corte SHALL poder iniciar la guía manualmente sin reservar una bienvenida tardía.

#### Scenario: Dos pestañas intentan reservar al mismo tiempo
- **WHEN** dos solicitudes de reserva llegan para el mismo recorrido elegible sin iniciar
- **THEN** exactamente una respuesta confirma la reserva y las demás no la vuelven a conceder

#### Scenario: Cuenta anterior a la activación
- **WHEN** una cuenta creada antes del corte consulta la guía por primera vez
- **THEN** puede iniciarla manualmente y no obtiene una reserva de bienvenida

### Requirement: Avance y reanudación por rol
La API SHALL conservar los pasos confirmados entre sesiones. SHALL admitir iniciar, omitir y retomar la guía sin perder avances. SHALL aceptar solo acciones del rol y SHALL distinguir entre revisión completada y omitida para el perfil de organización.

#### Scenario: Omitir y retomar en otra sesión
- **WHEN** la persona omite la guía tras resolver un paso y más tarde la retoma
- **THEN** la guía no vuelve a reclamar la bienvenida y devuelve ese paso en su estado confirmado

#### Scenario: Acción no permitida para el rol
- **WHEN** un voluntario intenta registrar la revisión del perfil de organización
- **THEN** la API rechaza la acción sin cambiar el progreso

### Requirement: Conciliación con hitos de negocio
Al iniciar, retomar o conciliar la guía, la API SHALL reconocer el perfil del voluntario según la misma regla que `GET /perfil`, y la preparación del gestor si su organización tiene un borrador guardado o una convocatoria publicada. SHALL NOT modificar esos recursos ni exigir una postulación.

#### Scenario: Datos ya guardados
- **WHEN** la persona inicia o retoma con un perfil ya completo o, para su organización, un borrador o publicación existente
- **THEN** la API devuelve el paso correspondiente como completado sin exigir repetir la acción

#### Scenario: No se confirma el requisito
- **WHEN** el perfil no está completo, o el gestor aún no confirma el guardado de un borrador o la publicación
- **THEN** el paso respectivo sigue pendiente si no se había completado antes

### Requirement: Finalización y reintentos
La API SHALL confirmar la finalización en la misma operación que resuelve el último paso. SHALL tolerar reintentos y acciones simultáneas sin perder hitos confirmados; un recorrido terminado SHALL NOT reabrirse ni volver a ofrecer bienvenida. Si una operación falla, SHALL devolver un error sin afirmar que se guardó el avance.

#### Scenario: Último paso resuelto
- **WHEN** se confirma el último paso pendiente, contando como resuelta una revisión de organización omitida
- **THEN** la API devuelve el recorrido como completado y conserva ese estado en consultas posteriores

#### Scenario: Desfase entre pestañas
- **WHEN** una pestaña reintenta una acción tras haber finalizado el recorrido en otra
- **THEN** la API conserva la finalización y el resultado confirmado de los pasos

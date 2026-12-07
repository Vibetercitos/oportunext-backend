# identidad Specification

## Purpose

Gestionar las cuentas de usuario de oXtunity y su sesión: registro de voluntarios, inicio y renovación de sesión, recuperación de contraseña, autorización por rol y gestión de cuentas por el administrador.

## Requirements

### Requirement: Registro de voluntario
El sistema SHALL permitir que una persona se registre como voluntario con sus nombres, sus apellidos, su correo, una contraseña y la aceptación del consentimiento de tratamiento de datos vigente, y SHALL registrar la fecha de aceptación y la versión del texto aceptado. El registro no inicia sesión.

#### Scenario: Registro exitoso
- **WHEN** una persona envía sus nombres, sus apellidos, su correo, una contraseña válida y acepta la versión vigente del consentimiento
- **THEN** el sistema crea la cuenta con rol `volunteer` y esos nombres y apellidos, registra la fecha y la versión aceptada, y responde 201 sin entregar tokens de sesión

#### Scenario: Registro sin nombres
- **WHEN** una persona intenta registrarse sin nombres o sin apellidos, o con menos de 2 caracteres en alguno
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` y no crea la cuenta

#### Scenario: Correo ya registrado
- **WHEN** una persona intenta registrarse con un correo que ya existe
- **THEN** el sistema responde 409 con el código `EMAIL_ALREADY_REGISTERED`, sin revelar el rol ni otros datos de la cuenta existente

#### Scenario: Registro sin aceptar el consentimiento
- **WHEN** una persona intenta registrarse sin aceptar el consentimiento
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` y no crea la cuenta

#### Scenario: Versión del consentimiento que no es la vigente
- **WHEN** una persona acepta una versión del consentimiento distinta de la vigente
- **THEN** el sistema responde 400 con el código `CONSENT_VERSION_MISMATCH` y no crea la cuenta

### Requirement: Política de contraseña y formato del correo
El sistema SHALL exigir contraseñas de al menos 10 caracteres y como máximo 72 bytes, y SHALL normalizar el correo (sin espacios al inicio o al final y en minúsculas) antes de guardarlo o compararlo.

#### Scenario: Contraseña demasiado corta
- **WHEN** una persona define una contraseña de menos de 10 caracteres
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` e indica el campo y el requisito

#### Scenario: Contraseña demasiado larga
- **WHEN** una persona define una contraseña de más de 72 bytes, aunque tenga menos de 72 caracteres por usar letras con tilde
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` e indica el campo y el requisito

#### Scenario: Mismo correo con distinta escritura
- **WHEN** una persona intenta registrarse con `Ana@Correo.com` y ya existe la cuenta `ana@correo.com`
- **THEN** el sistema lo trata como el mismo correo y responde 409 con el código `EMAIL_ALREADY_REGISTERED`

### Requirement: Inicio de sesión
El sistema SHALL autenticar con correo y contraseña cuando la cuenta está activa y, si es de un gestor, su organización también lo está, y SHALL responder con un access token de 15 minutos, un refresh token de 7 días y los mismos datos del usuario que devuelve la consulta de la sesión actual.

#### Scenario: Login exitoso
- **WHEN** un usuario con cuenta activa envía su correo y contraseña correctos
- **THEN** el sistema responde 200 con un access token, un refresh token y los datos del usuario

#### Scenario: Credenciales inválidas
- **WHEN** un usuario envía un correo o una contraseña incorrectos, o el correo de una cuenta que aún no definió su contraseña
- **THEN** el sistema responde 401 con el código `INVALID_CREDENTIALS`, sin indicar si el correo existe

#### Scenario: Cuenta desactivada
- **WHEN** un usuario con la cuenta desactivada envía su contraseña correcta
- **THEN** el sistema responde 401 con el mismo código `INVALID_CREDENTIALS`

#### Scenario: Gestor de una organización desactivada
- **WHEN** un gestor cuya organización está desactivada envía su contraseña correcta
- **THEN** el sistema responde 401 con el mismo código `INVALID_CREDENTIALS`

### Requirement: Contenido del access token
El sistema SHALL incluir en el access token solo el identificador del usuario, su rol y, para gestores, el identificador de su organización, sin datos personales.

#### Scenario: Token de un gestor
- **WHEN** un gestor inicia sesión
- **THEN** su access token contiene su identificador, el rol `manager` y el identificador de su organización, y no contiene su correo ni su nombre

### Requirement: Consulta de la sesión actual
El sistema SHALL devolver al usuario autenticado su identificador, su correo, sus nombres, sus apellidos, si le falta completar el nombre, su rol y, si es gestor, el identificador y el nombre de su organización.

#### Scenario: Consulta de un gestor
- **WHEN** un gestor autenticado consulta su sesión actual
- **THEN** el sistema responde 200 con su identificador, correo, nombres, apellidos, rol `manager` y el identificador y nombre de su organización

#### Scenario: Consulta de un voluntario
- **WHEN** un voluntario autenticado consulta su sesión actual
- **THEN** el sistema responde 200 con su identificador, correo, nombres, apellidos y rol `volunteer`, y la organización vacía

#### Scenario: Cuenta sin nombre
- **WHEN** consulta su sesión una cuenta creada antes de que el registro pidiera nombres y que no los tiene
- **THEN** el sistema responde 200 con los nombres vacíos y la indicación de que le falta completar el nombre

### Requirement: Endpoints protegidos por defecto
El sistema SHALL exigir un access token válido en todo endpoint, salvo los declarados públicos: registro, inicio de sesión, renovación, cierre de sesión, solicitud de recuperación, verificación de un enlace, definición de contraseña desde un enlace y estado del servicio.

#### Scenario: Endpoint protegido sin token
- **WHEN** una petición llega a un endpoint protegido sin access token, o con uno inválido o expirado
- **THEN** el sistema responde 401 con el código `UNAUTHENTICATED`

#### Scenario: Endpoint público sin token
- **WHEN** una petición sin access token llega al endpoint de estado del servicio
- **THEN** el sistema la procesa

### Requirement: Autorización por rol
El sistema SHALL restringir cada endpoint protegido a los roles autorizados y SHALL rechazar la petición cuando el rol del usuario no está autorizado.

#### Scenario: Acceso autorizado
- **WHEN** un usuario con un rol autorizado para un endpoint hace la petición con un access token válido
- **THEN** el sistema procesa la petición

#### Scenario: Acceso no autorizado por rol
- **WHEN** un usuario autenticado con un rol no autorizado para ese endpoint hace la petición
- **THEN** el sistema responde 403 con el código `FORBIDDEN`, sin indicar qué roles tendrían acceso

### Requirement: Renovación de sesión con rotación
El sistema SHALL entregar un nuevo access token y un nuevo refresh token a partir de un refresh token vigente, invalidando el anterior, y SHALL volver a comprobar el rol, la organización y el estado de la cuenta al hacerlo.

#### Scenario: Renovación exitosa
- **WHEN** el cliente envía un refresh token vigente de una cuenta activa
- **THEN** el sistema responde 200 con un nuevo access token y un nuevo refresh token, y el refresh token anterior queda reemplazado

#### Scenario: Refresh token revocado o expirado
- **WHEN** el cliente envía un refresh token revocado, expirado o desconocido
- **THEN** el sistema responde 401 con el código `INVALID_REFRESH_TOKEN` y el cliente debe iniciar sesión de nuevo

#### Scenario: Cuenta u organización desactivada
- **WHEN** el cliente envía un refresh token vigente de una cuenta desactivada, o de un gestor cuya organización está desactivada
- **THEN** el sistema responde 401 con el código `INVALID_REFRESH_TOKEN`

### Requirement: Reuso de un refresh token reemplazado
El sistema SHALL aceptar un refresh token ya reemplazado solo durante los 30 segundos siguientes a su reemplazo, y SHALL revocar todas las sesiones de la cuenta si se usa después de ese margen.

#### Scenario: Reuso dentro del margen
- **WHEN** se usa un refresh token reemplazado hace menos de 30 segundos, por ejemplo desde otra pestaña
- **THEN** el sistema entrega un nuevo par de tokens sin revocar la sesión

#### Scenario: Reuso fuera del margen
- **WHEN** se usa un refresh token reemplazado hace más de 30 segundos
- **THEN** el sistema responde 401 con el código `INVALID_REFRESH_TOKEN` y revoca todas las sesiones activas de esa cuenta

### Requirement: Cierre de sesión
El sistema SHALL cerrar la sesión a partir de su refresh token, sin exigir un access token vigente, revocándolo para que no sirva para renovarla, y SHALL responder igual si ese refresh token ya estaba revocado, vencido o no existe. El access token ya emitido sigue siendo válido hasta su expiración.

#### Scenario: Logout exitoso
- **WHEN** el cliente cierra sesión enviando su refresh token
- **THEN** el sistema revoca ese refresh token, responde 204 y las renovaciones posteriores con ese token responden 401

#### Scenario: Logout con el access token expirado
- **WHEN** el cliente cierra sesión con su access token ya expirado y su refresh token vigente
- **THEN** el sistema revoca el refresh token y responde 204

#### Scenario: Logout repetido
- **WHEN** el cliente cierra sesión con un refresh token ya revocado o desconocido
- **THEN** el sistema responde 204 sin error

#### Scenario: Access token emitido antes del logout
- **WHEN** se usa el access token emitido antes de cerrar la sesión
- **THEN** el sistema lo acepta hasta que expira, como máximo 15 minutos después de su emisión

### Requirement: Verificación de un enlace antes de usarlo
El sistema SHALL permitir comprobar si un enlace de primera contraseña o de recuperación sigue vigente para su propósito, sin usarlo, para que el cliente no pida una contraseña con un enlace que ya no sirve.

#### Scenario: Enlace vigente
- **WHEN** el cliente consulta un enlace vigente, sin usar y del tipo indicado
- **THEN** el sistema responde 204 y el enlace sigue disponible para un uso

#### Scenario: Enlace no válido
- **WHEN** el cliente consulta un enlace vencido, ya usado, desconocido o de otro tipo
- **THEN** el sistema responde 400 con el código `INVALID_OR_EXPIRED_LINK`

### Requirement: Primera contraseña de una cuenta creada por el administrador
El sistema SHALL enviar a cada cuenta de gestor creada por el administrador un enlace de un solo uso, vigente por 72 horas, para que defina su contraseña por primera vez.

#### Scenario: Definir la primera contraseña
- **WHEN** el usuario abre el enlace vigente y define una contraseña válida
- **THEN** el sistema guarda la contraseña, invalida el enlace, responde 204 y la cuenta queda lista para iniciar sesión

#### Scenario: Enlace vencido o ya usado
- **WHEN** el usuario intenta usar un enlace vencido, ya utilizado o de recuperación
- **THEN** el sistema responde 400 con el código `INVALID_OR_EXPIRED_LINK` y no define la contraseña

### Requirement: Recuperación de contraseña
El sistema SHALL enviar, a pedido, un enlace de un solo uso vigente por 30 minutos para definir una nueva contraseña, SHALL responder igual exista o no el correo, y SHALL revocar todas las sesiones de la cuenta al usarlo. El enlace también sirve a una cuenta que aún no definió su contraseña.

#### Scenario: Solicitud de recuperación
- **WHEN** una persona solicita recuperar la contraseña de un correo
- **THEN** el sistema responde 202 con el mismo cuerpo exista o no una cuenta con ese correo, y envía el enlace solo si existe

#### Scenario: Nueva contraseña con enlace vigente
- **WHEN** el usuario abre el enlace vigente y define una nueva contraseña válida
- **THEN** el sistema actualiza la contraseña, invalida el enlace, revoca todas las sesiones activas de esa cuenta y responde 204

#### Scenario: Enlace de recuperación vencido o ya usado
- **WHEN** el usuario intenta usar un enlace de recuperación vencido, ya utilizado o de primera contraseña
- **THEN** el sistema responde 400 con el código `INVALID_OR_EXPIRED_LINK` y no cambia la contraseña

#### Scenario: Cuenta que aún no definió su contraseña
- **WHEN** un gestor cuyo enlace de primera contraseña venció solicita recuperar la contraseña
- **THEN** el sistema le envía un enlace con el que define su contraseña

### Requirement: Límite de intentos en credenciales
El sistema SHALL limitar los intentos en el inicio de sesión, la solicitud de recuperación, la verificación de un enlace y la definición de contraseña desde un enlace, y SHALL responder 429 al superar el límite, indicando cuándo reintentar y sin indicar si la cuenta existe.

#### Scenario: Ráfaga de intentos de login
- **WHEN** se superan los intentos permitidos de inicio de sesión en el periodo
- **THEN** el sistema responde 429 con el código `TOO_MANY_REQUESTS` y el encabezado `Retry-After` en segundos, hasta que termina el periodo

### Requirement: Formato de los errores
El sistema SHALL responder todo error con un cuerpo JSON con el código HTTP, un código de error estable en inglés y un mensaje para desarrolladores, y en los errores de validación SHALL indicar cada campo rechazado. SHALL NOT exponer trazas, consultas ni otros detalles internos.

#### Scenario: Error de validación
- **WHEN** una petición llega con campos faltantes o con un formato inválido
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` y la lista de campos rechazados con su motivo

#### Scenario: Error inesperado
- **WHEN** ocurre un error no previsto al procesar una petición
- **THEN** el sistema responde 500 con el código `INTERNAL_ERROR`, sin trazas ni detalles internos, y registra el detalle en sus logs

### Requirement: Primer administrador
El sistema SHALL crear la cuenta del primer administrador a partir de la configuración del despliegue, una sola vez, con sus nombres y apellidos si la configuración los trae, y SHALL NOT ofrecer ninguna operación para crear cuentas de administrador desde la aplicación en el MVP 1.

#### Scenario: Despliegue inicial
- **WHEN** se ejecuta la semilla en un sistema sin administradores
- **THEN** el sistema crea la cuenta del administrador con el correo, la contraseña y, si están configurados, los nombres y apellidos

#### Scenario: Semilla repetida
- **WHEN** se vuelve a ejecutar la semilla con un administrador ya creado
- **THEN** el sistema no crea otra cuenta ni modifica la existente

### Requirement: Gestión de cuentas por el administrador
El sistema SHALL permitir que el administrador liste, paginadas y filtrables por rol, las cuentas de voluntarios y gestores con su rol y estado, y que active o desactive una de ellas. Desactivar una cuenta revoca sus sesiones. Las cuentas de administrador no se listan ni se desactivan desde la aplicación.

#### Scenario: Listar cuentas
- **WHEN** el administrador pide una página de la lista de cuentas
- **THEN** el sistema devuelve los voluntarios y gestores de esa página con su rol y estado, y el total de cuentas, sin incluir administradores

#### Scenario: Desactivar una cuenta
- **WHEN** el administrador desactiva la cuenta de un usuario con una sesión abierta
- **THEN** ese usuario no puede renovar su sesión ni volver a iniciarla hasta ser reactivado

#### Scenario: Reactivar una cuenta
- **WHEN** el administrador reactiva una cuenta desactivada
- **THEN** ese usuario puede volver a iniciar sesión

#### Scenario: Cuenta inexistente o de administrador
- **WHEN** el administrador intenta activar o desactivar una cuenta que no existe o que es de administrador
- **THEN** el sistema responde 404 con el código `NOT_FOUND`

#### Scenario: Acceso de otro rol
- **WHEN** un voluntario o un gestor intenta listar, activar o desactivar cuentas
- **THEN** el sistema responde 403 con el código `FORBIDDEN`

### Requirement: Resumen administrativo de un usuario
El sistema SHALL permitir que el administrador consulte nombre y ubicación del perfil, presencia de CV y recuentos de postulaciones, aceptaciones y denuncias de un usuario, sin revelar claves de archivos ni el contenido de denuncias.

#### Scenario: Usuario existente
- **WHEN** el administrador consulta `GET /admin/users/:id/overview`
- **THEN** el sistema devuelve los datos disponibles y ceros para los recuentos sin actividad

#### Scenario: Usuario sin perfil
- **WHEN** el usuario todavía no completó un perfil
- **THEN** los campos de perfil son nulos y los recuentos siguen disponibles

#### Scenario: Otro rol
- **WHEN** un voluntario o gestor consulta el resumen administrativo
- **THEN** el sistema responde 403

### Requirement: Contexto visual del listado administrativo de usuarios
El sistema SHALL incluir nombre y ubicación del perfil cuando existan en cada usuario listado, manteniendo correo, rol, estado, organización y paginación.

#### Scenario: Usuario con perfil
- **WHEN** un administrador consulta una página de usuarios
- **THEN** cada fila con perfil incluye nombre y ubicación de ese perfil

#### Scenario: Usuario sin perfil
- **WHEN** el usuario aún no completó un perfil
- **THEN** nombre y ubicación son nulos y el correo permanece disponible

### Requirement: Enlaces de cuenta por el transporte de correo configurado
El sistema SHALL enviar los enlaces de primera contraseña y de recuperación por el mismo transporte de correo configurado para el resto del sistema (SMTP o proveedor con API HTTP), con el mismo contenido en ambos.

#### Scenario: Enlace de recuperación por el proveedor con API HTTP
- **WHEN** el transporte configurado es el proveedor con API HTTP y una persona con cuenta solicita recuperar la contraseña
- **THEN** el sistema le envía el enlace de recuperación por la API del proveedor y responde 202

#### Scenario: El proveedor falla al enviar el enlace
- **WHEN** el proveedor responde con un error al enviar un enlace de cuenta
- **THEN** el sistema registra la falla sin el destinatario ni el enlace, y la respuesta al usuario no cambia

### Requirement: Nombre de la cuenta
El sistema SHALL permitir que cualquier usuario autenticado cambie sus nombres y apellidos, con la misma regla de formato del registro, y SHALL usar esos nombres en todo lugar donde se muestre a la persona.

#### Scenario: Completar el nombre
- **WHEN** un usuario autenticado envía nombres y apellidos válidos
- **THEN** el sistema los guarda en su cuenta y responde con la sesión actualizada, sin la indicación de que le falta el nombre

#### Scenario: Nombre inválido
- **WHEN** un usuario autenticado envía un nombre o un apellido con menos de 2 o más de 80 caracteres
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` y no cambia la cuenta

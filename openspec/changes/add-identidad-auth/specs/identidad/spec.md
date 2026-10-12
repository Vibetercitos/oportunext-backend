# Spec Delta

## Purpose

Gestionar las cuentas de usuario de OportuNext y su sesión: registro de voluntarios, inicio y renovación de sesión, recuperación de contraseña, autorización por rol y gestión de cuentas por el administrador.

## ADDED Requirements

### Requirement: Registro de voluntario
El sistema SHALL permitir que una persona se registre como voluntario con correo, contraseña y la aceptación del consentimiento de tratamiento de datos vigente, y SHALL registrar la fecha de aceptación y la versión del texto aceptado. El registro no inicia sesión.

#### Scenario: Registro exitoso
- **WHEN** una persona envía su correo, una contraseña válida y acepta la versión vigente del consentimiento
- **THEN** el sistema crea la cuenta con rol `voluntario`, registra la fecha y la versión aceptada, y responde sin entregar tokens de sesión

#### Scenario: Correo ya registrado
- **WHEN** una persona intenta registrarse con un correo que ya existe
- **THEN** el sistema rechaza el registro con un mensaje genérico que no revela el rol ni otros datos de la cuenta existente

#### Scenario: Registro sin aceptar el consentimiento
- **WHEN** una persona intenta registrarse sin aceptar el consentimiento, o aceptando una versión que no es la vigente
- **THEN** el sistema rechaza el registro

### Requirement: Política de contraseña y formato del correo
El sistema SHALL exigir contraseñas de al menos 10 caracteres y como máximo 72 bytes, y SHALL normalizar el correo (sin espacios al inicio o al final y en minúsculas) antes de guardarlo o compararlo.

#### Scenario: Contraseña demasiado corta
- **WHEN** una persona define una contraseña de menos de 10 caracteres
- **THEN** el sistema la rechaza indicando el requisito

#### Scenario: Mismo correo con distinta escritura
- **WHEN** una persona intenta registrarse con `Ana@Correo.com` y ya existe la cuenta `ana@correo.com`
- **THEN** el sistema lo trata como el mismo correo y rechaza el registro

### Requirement: Inicio de sesión
El sistema SHALL autenticar con correo y contraseña cuando la cuenta está activa y, si es de un gestor, su organización también lo está, y SHALL responder con un access token de 15 minutos, un refresh token de 7 días, el rol y la organización del usuario.

#### Scenario: Login exitoso
- **WHEN** un usuario con cuenta activa envía su correo y contraseña correctos
- **THEN** el sistema responde con un access token, un refresh token, su rol y su organización si la tiene

#### Scenario: Credenciales inválidas
- **WHEN** un usuario envía un correo o una contraseña incorrectos
- **THEN** el sistema rechaza el login con un error genérico, sin indicar si el correo existe

#### Scenario: Cuenta desactivada
- **WHEN** un usuario con la cuenta desactivada envía su contraseña correcta
- **THEN** el sistema rechaza el login con el mismo error genérico

#### Scenario: Gestor de una organización desactivada
- **WHEN** un gestor cuya organización está desactivada envía su contraseña correcta
- **THEN** el sistema rechaza el login con el mismo error genérico

### Requirement: Contenido del access token
El sistema SHALL incluir en el access token solo el identificador del usuario, su rol y, para gestores, el identificador de su organización, sin datos personales.

#### Scenario: Token de un gestor
- **WHEN** un gestor inicia sesión
- **THEN** su access token contiene su identificador, el rol `gestor` y el identificador de su organización, y no contiene su correo ni su nombre

### Requirement: Consulta de la sesión actual
El sistema SHALL devolver al usuario autenticado su identificador, su correo, su rol y su organización si la tiene.

#### Scenario: Consulta con sesión válida
- **WHEN** un usuario autenticado consulta su sesión actual
- **THEN** el sistema responde con su identificador, correo, rol y organización

### Requirement: Endpoints protegidos por defecto
El sistema SHALL exigir un access token válido en todo endpoint, salvo los declarados públicos: registro, inicio de sesión, renovación, solicitud de recuperación, definición de contraseña y verificación del estado del servicio.

#### Scenario: Endpoint protegido sin token
- **WHEN** una petición llega a un endpoint protegido sin access token, o con uno inválido o expirado
- **THEN** el sistema responde 401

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
- **THEN** el sistema responde 403 sin indicar qué roles tendrían acceso

### Requirement: Renovación de sesión con rotación
El sistema SHALL entregar un nuevo access token y un nuevo refresh token a partir de un refresh token vigente, invalidando el anterior, y SHALL volver a comprobar el rol, la organización y el estado de la cuenta al hacerlo.

#### Scenario: Renovación exitosa
- **WHEN** el cliente envía un refresh token vigente de una cuenta activa
- **THEN** el sistema responde con un nuevo access token y un nuevo refresh token, y el refresh token anterior queda reemplazado

#### Scenario: Refresh token revocado o expirado
- **WHEN** el cliente envía un refresh token revocado o expirado
- **THEN** el sistema rechaza la renovación y el cliente debe iniciar sesión de nuevo

#### Scenario: Cuenta u organización desactivada
- **WHEN** el cliente envía un refresh token vigente de una cuenta desactivada, o de un gestor cuya organización está desactivada
- **THEN** el sistema rechaza la renovación

### Requirement: Reuso de un refresh token reemplazado
El sistema SHALL aceptar un refresh token ya reemplazado solo durante los 30 segundos siguientes a su reemplazo, y SHALL revocar todas las sesiones de la cuenta si se usa después de ese margen.

#### Scenario: Reuso dentro del margen
- **WHEN** se usa un refresh token reemplazado hace menos de 30 segundos, por ejemplo desde otra pestaña
- **THEN** el sistema entrega un nuevo par de tokens sin revocar la sesión

#### Scenario: Reuso fuera del margen
- **WHEN** se usa un refresh token reemplazado hace más de 30 segundos
- **THEN** el sistema rechaza la renovación y revoca todas las sesiones activas de esa cuenta

### Requirement: Cierre de sesión
El sistema SHALL revocar el refresh token de la sesión que se cierra, de modo que no pueda usarse de nuevo para renovarla aunque no haya expirado. El access token ya emitido sigue siendo válido hasta su expiración.

#### Scenario: Logout exitoso
- **WHEN** un usuario autenticado cierra sesión
- **THEN** el sistema revoca su refresh token y las renovaciones posteriores con ese token son rechazadas

#### Scenario: Access token emitido antes del logout
- **WHEN** se usa el access token emitido antes de cerrar la sesión
- **THEN** el sistema lo acepta hasta que expira, como máximo 15 minutos después de su emisión

### Requirement: Primera contraseña de una cuenta creada por el administrador
El sistema SHALL enviar a cada cuenta de gestor creada por el administrador un enlace de un solo uso, vigente por 72 horas, para que defina su contraseña por primera vez.

#### Scenario: Definir la primera contraseña
- **WHEN** el usuario abre el enlace vigente y define una contraseña válida
- **THEN** el sistema guarda la contraseña, invalida el enlace y la cuenta queda lista para iniciar sesión

#### Scenario: Enlace vencido o ya usado
- **WHEN** el usuario intenta usar un enlace vencido o ya utilizado
- **THEN** el sistema lo rechaza y no define la contraseña

### Requirement: Recuperación de contraseña
El sistema SHALL enviar, a pedido, un enlace de un solo uso vigente por 30 minutos para definir una nueva contraseña, SHALL responder igual exista o no el correo, y SHALL revocar todas las sesiones de la cuenta al usarlo. El enlace también sirve a una cuenta que aún no definió su contraseña.

#### Scenario: Solicitud de recuperación
- **WHEN** una persona solicita recuperar la contraseña de un correo
- **THEN** el sistema responde con el mismo mensaje exista o no una cuenta con ese correo, y envía el enlace solo si existe

#### Scenario: Nueva contraseña con enlace vigente
- **WHEN** el usuario abre el enlace vigente y define una nueva contraseña válida
- **THEN** el sistema actualiza la contraseña, invalida el enlace y revoca todas las sesiones activas de esa cuenta

#### Scenario: Enlace de recuperación vencido o ya usado
- **WHEN** el usuario intenta usar un enlace de recuperación vencido o ya utilizado
- **THEN** el sistema lo rechaza y no cambia la contraseña

#### Scenario: Cuenta que aún no definió su contraseña
- **WHEN** un gestor cuyo enlace de primera contraseña venció solicita recuperar la contraseña
- **THEN** el sistema le envía un enlace con el que define su contraseña

### Requirement: Límite de intentos en credenciales
El sistema SHALL limitar los intentos en el inicio de sesión, la solicitud de recuperación y la definición de contraseña, y SHALL responder 429 al superar el límite, sin indicar si la cuenta existe.

#### Scenario: Ráfaga de intentos de login
- **WHEN** se superan los intentos permitidos de inicio de sesión en el periodo
- **THEN** el sistema responde 429 hasta que termina el periodo

### Requirement: Primer administrador
El sistema SHALL crear la cuenta del primer administrador a partir de la configuración del despliegue, una sola vez, y SHALL NOT ofrecer ninguna operación para crear cuentas de administrador desde la aplicación en el MVP 1.

#### Scenario: Despliegue inicial
- **WHEN** se ejecuta la semilla en un sistema sin administradores
- **THEN** el sistema crea la cuenta del administrador con los datos de la configuración

#### Scenario: Semilla repetida
- **WHEN** se vuelve a ejecutar la semilla con un administrador ya creado
- **THEN** el sistema no crea otra cuenta ni modifica la existente

### Requirement: Gestión de cuentas por el administrador
El sistema SHALL permitir que el administrador liste las cuentas de voluntarios y gestores con su rol y estado, y que active o desactive una de ellas. Desactivar una cuenta revoca sus sesiones. Las cuentas de administrador no se listan ni se desactivan desde la aplicación.

#### Scenario: Listar cuentas
- **WHEN** el administrador pide la lista de cuentas
- **THEN** el sistema devuelve los voluntarios y gestores con su rol y estado, sin incluir administradores

#### Scenario: Desactivar una cuenta
- **WHEN** el administrador desactiva la cuenta de un usuario con una sesión abierta
- **THEN** ese usuario no puede renovar su sesión ni volver a iniciarla hasta ser reactivado

#### Scenario: Reactivar una cuenta
- **WHEN** el administrador reactiva una cuenta desactivada
- **THEN** ese usuario puede volver a iniciar sesión

#### Scenario: Acceso de otro rol
- **WHEN** un voluntario o un gestor intenta listar, activar o desactivar cuentas
- **THEN** el sistema responde 403

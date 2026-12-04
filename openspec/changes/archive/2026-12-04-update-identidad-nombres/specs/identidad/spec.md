# Spec Delta

## MODIFIED Requirements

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

### Requirement: Primer administrador
El sistema SHALL crear la cuenta del primer administrador a partir de la configuración del despliegue, una sola vez, con sus nombres y apellidos si la configuración los trae, y SHALL NOT ofrecer ninguna operación para crear cuentas de administrador desde la aplicación en el MVP 1.

#### Scenario: Despliegue inicial
- **WHEN** se ejecuta la semilla en un sistema sin administradores
- **THEN** el sistema crea la cuenta del administrador con el correo, la contraseña y, si están configurados, los nombres y apellidos

#### Scenario: Semilla repetida
- **WHEN** se vuelve a ejecutar la semilla con un administrador ya creado
- **THEN** el sistema no crea otra cuenta ni modifica la existente

## ADDED Requirements

### Requirement: Nombre de la cuenta
El sistema SHALL permitir que cualquier usuario autenticado cambie sus nombres y apellidos, con la misma regla de formato del registro, y SHALL usar esos nombres en todo lugar donde se muestre a la persona.

#### Scenario: Completar el nombre
- **WHEN** un usuario autenticado envía nombres y apellidos válidos
- **THEN** el sistema los guarda en su cuenta y responde con la sesión actualizada, sin la indicación de que le falta el nombre

#### Scenario: Nombre inválido
- **WHEN** un usuario autenticado envía un nombre o un apellido con menos de 2 o más de 80 caracteres
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` y no cambia la cuenta

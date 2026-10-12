# Spec Delta

## Purpose

Autenticar y autorizar a los 3 roles de OportuNext (voluntario, gestor, administrador), y sostener el ciclo de vida de sesión (tokens, recuperación de contraseña, revocación) del que depende el resto de los módulos.

## ADDED Requirements

### Requirement: Registro de voluntario
El sistema SHALL permitir que una persona se registre como voluntario con correo y contraseña, aceptando el consentimiento de tratamiento de datos antes de crear la cuenta.

#### Scenario: Registro exitoso
- **WHEN** una persona envía correo, contraseña y acepta el consentimiento de datos
- **THEN** el sistema crea la cuenta con rol `voluntario` y queda lista para iniciar sesión

#### Scenario: Correo ya registrado
- **WHEN** una persona intenta registrarse con un correo que ya existe
- **THEN** el sistema rechaza el registro sin revelar si el correo pertenece a otra cuenta ni a qué rol

#### Scenario: Registro sin aceptar el consentimiento
- **WHEN** una persona intenta registrarse sin aceptar el consentimiento de tratamiento de datos
- **THEN** el sistema rechaza el registro

### Requirement: Cuentas de gestor y administrador creadas sin autoregistro
El sistema SHALL permitir que solo un administrador cree cuentas con rol `gestor` o `administrador`; estas cuentas no se autoregistran.

#### Scenario: Administrador crea un gestor
- **WHEN** un administrador da de alta una organización piloto y su gestor
- **THEN** el sistema crea la cuenta con rol `gestor` sin contraseña definida y dispara el flujo de set password

### Requirement: Login con email y contraseña
El sistema SHALL autenticar con correo y contraseña, devolviendo un access token y un refresh token cuando las credenciales son válidas y la cuenta está activa.

#### Scenario: Login exitoso
- **WHEN** un usuario envía su correo y contraseña correctos y su cuenta está activa
- **THEN** el sistema responde con un access token, un refresh token y el rol del usuario

#### Scenario: Credenciales inválidas
- **WHEN** un usuario envía un correo o contraseña incorrectos
- **THEN** el sistema rechaza el login con un error genérico, sin indicar si el correo existe

#### Scenario: Cuenta desactivada
- **WHEN** un usuario con la cuenta desactivada por el administrador intenta iniciar sesión
- **THEN** el sistema rechaza el login aunque la contraseña sea correcta

### Requirement: Autorización basada en roles
El sistema SHALL restringir cada endpoint protegido a los roles autorizados (`voluntario`, `gestor`, `administrador`) y SHALL rechazar la petición si el rol del token no está autorizado para ese endpoint.

#### Scenario: Acceso autorizado
- **WHEN** un usuario con un rol autorizado para un endpoint hace la petición con un access token válido
- **THEN** el sistema procesa la petición

#### Scenario: Acceso no autorizado por rol
- **WHEN** un usuario autenticado pero con un rol no autorizado para ese endpoint hace la petición
- **THEN** el sistema responde 403 sin exponer qué roles sí tendrían acceso

#### Scenario: Petición sin token o con token inválido
- **WHEN** una petición a un endpoint protegido llega sin access token o con uno inválido/expirado
- **THEN** el sistema responde 401

### Requirement: Set password para cuentas creadas por el administrador
El sistema SHALL permitir que un usuario con cuenta creada por un administrador (gestor o administrador) defina su contraseña por primera vez mediante un enlace de un solo uso enviado por correo.

#### Scenario: Primera definición de contraseña
- **WHEN** el usuario abre el enlace de set password vigente y define una contraseña
- **THEN** el sistema guarda la contraseña, invalida el enlace y la cuenta queda lista para iniciar sesión

#### Scenario: Enlace de set password expirado o ya usado
- **WHEN** el usuario intenta usar un enlace de set password vencido o ya utilizado
- **THEN** el sistema lo rechaza y no permite definir la contraseña con ese enlace

### Requirement: Recuperación de contraseña (forgot password)
El sistema SHALL permitir solicitar un enlace de recuperación de contraseña por correo y SHALL permitir definir una nueva contraseña solo mientras ese enlace esté vigente y sin usar.

#### Scenario: Solicitud de recuperación
- **WHEN** un usuario solicita recuperar su contraseña con su correo
- **THEN** el sistema envía un enlace de recuperación de un solo uso si el correo pertenece a una cuenta, y responde igual aunque el correo no exista

#### Scenario: Cambio de contraseña con enlace vigente
- **WHEN** el usuario abre el enlace de recuperación vigente y define una nueva contraseña
- **THEN** el sistema actualiza la contraseña, invalida el enlace y revoca todos los refresh tokens activos de esa cuenta

#### Scenario: Enlace de recuperación expirado o ya usado
- **WHEN** el usuario intenta usar un enlace de recuperación vencido o ya utilizado
- **THEN** el sistema lo rechaza y no cambia la contraseña

### Requirement: Renovación de sesión con refresh token
El sistema SHALL permitir obtener un nuevo access token a partir de un refresh token válido y no revocado, sin pedir credenciales de nuevo.

#### Scenario: Refresh exitoso
- **WHEN** el cliente envía un refresh token válido, vigente y no revocado
- **THEN** el sistema responde con un nuevo access token

#### Scenario: Refresh token revocado o expirado
- **WHEN** el cliente envía un refresh token que fue revocado (blacklist) o ya expiró
- **THEN** el sistema rechaza la renovación y el cliente debe iniciar sesión de nuevo

### Requirement: Logout con blacklist de tokens
El sistema SHALL permitir cerrar sesión revocando el refresh token usado, de forma que ese token no pueda usarse de nuevo para renovar la sesión aunque no haya expirado todavía.

#### Scenario: Logout exitoso
- **WHEN** un usuario autenticado cierra sesión
- **THEN** el sistema agrega su refresh token a la blacklist y las renovaciones posteriores con ese token son rechazadas

#### Scenario: Desactivación de cuenta revoca sus sesiones
- **WHEN** el administrador desactiva una cuenta
- **THEN** el sistema revoca los refresh tokens activos de esa cuenta, de forma que no pueda renovar su sesión aunque el access token todavía no haya expirado

### Requirement: Alta de una organización piloto
El sistema SHALL permitir que un administrador dé de alta una organización piloto junto con la cuenta de su gestor.

#### Scenario: Alta de organización y gestor
- **WHEN** un administrador da de alta una organización piloto y los datos de su gestor
- **THEN** el sistema crea la organización activa y la cuenta del gestor sin contraseña, disparando el flujo de set password

### Requirement: Panel de administración — organizaciones
El sistema SHALL permitir que el administrador liste las organizaciones con su estado y sus gestores, y SHALL permitir activar o desactivar una organización. Una organización desactivada no puede publicar convocatorias nuevas ni sus gestores iniciar sesión, y sus convocatorias publicadas dejan de ser visibles mientras esté desactivada.

#### Scenario: Listar organizaciones
- **WHEN** un administrador pide la lista de organizaciones
- **THEN** el sistema la devuelve con el estado de cada una y sus gestores

#### Scenario: Desactivar una organización
- **WHEN** el administrador desactiva una organización
- **THEN** sus gestores no pueden iniciar sesión y sus convocatorias publicadas dejan de ser visibles en búsqueda, mapa y "cerca de mí"

#### Scenario: Reactivar una organización
- **WHEN** el administrador reactiva una organización desactivada
- **THEN** sus gestores vuelven a poder iniciar sesión y sus convocatorias publicadas vuelven a ser visibles

### Requirement: Panel de administración — usuarios
El sistema SHALL permitir que el administrador liste los usuarios (voluntarios y gestores) con su estado, y SHALL permitir activar o desactivar una cuenta.

#### Scenario: Listar usuarios
- **WHEN** un administrador pide la lista de usuarios
- **THEN** el sistema la devuelve con el estado de cada uno

#### Scenario: Desactivar un usuario
- **WHEN** el administrador desactiva la cuenta de un usuario
- **THEN** ese usuario no puede iniciar sesión hasta ser reactivado

### Requirement: Acceso al panel de administración restringido al rol administrador
El sistema SHALL denegar el acceso a las operaciones del panel de administración (organizaciones, usuarios) a cualquier usuario que no tenga el rol `administrador`.

#### Scenario: Acceso denegado a otro rol
- **WHEN** un voluntario o gestor intenta usar una operación del panel de administración
- **THEN** el sistema deniega el acceso

# Spec Delta

## MODIFIED Requirements

### Requirement: Alta de una organización piloto con su gestor
El sistema SHALL permitir que el administrador dé de alta una organización piloto, con su nombre y los nombres, apellidos y correo de su gestor, junto con la cuenta de ese gestor, en una sola operación. La organización queda activa y el gestor recibe el enlace para definir su primera contraseña.

#### Scenario: Alta exitosa
- **WHEN** el administrador envía el nombre de la organización y los nombres, apellidos y correo de su gestor
- **THEN** el sistema crea la organización activa y la cuenta del gestor sin contraseña y con sus nombres, le envía el enlace para definirla y responde 201 con la organización y su gestor, incluido su nombre

#### Scenario: Alta sin nombres del gestor
- **WHEN** el administrador envía el alta sin los nombres o sin los apellidos del gestor
- **THEN** el sistema responde 400 con el código `VALIDATION_ERROR` y no crea la organización ni la cuenta

#### Scenario: Correo del gestor ya registrado
- **WHEN** el correo del gestor ya pertenece a otra cuenta
- **THEN** el sistema responde 409 con el código `EMAIL_ALREADY_REGISTERED` y no crea la organización ni la cuenta

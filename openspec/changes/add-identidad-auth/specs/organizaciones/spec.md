# Spec Delta

## Purpose

Gestionar las organizaciones piloto de OportuNext: su alta junto con la cuenta de su gestor, y su activación y desactivación por el administrador.

## ADDED Requirements

### Requirement: Alta de una organización piloto con su gestor
El sistema SHALL permitir que el administrador dé de alta una organización piloto junto con la cuenta de su gestor, en una sola operación. La organización queda activa y el gestor recibe el enlace para definir su primera contraseña.

#### Scenario: Alta exitosa
- **WHEN** el administrador envía los datos de la organización y el correo de su gestor
- **THEN** el sistema crea la organización activa y la cuenta del gestor sin contraseña, y le envía el enlace para definirla

#### Scenario: Correo del gestor ya registrado
- **WHEN** el correo del gestor ya pertenece a otra cuenta
- **THEN** el sistema rechaza el alta y no crea la organización ni la cuenta

### Requirement: Listado de organizaciones
El sistema SHALL permitir que el administrador liste las organizaciones con su estado y sus gestores.

#### Scenario: Listar organizaciones
- **WHEN** el administrador pide la lista de organizaciones
- **THEN** el sistema la devuelve con el estado de cada una y sus gestores

### Requirement: Activación y desactivación de una organización
El sistema SHALL permitir que el administrador active o desactive una organización. Al desactivarla, el sistema revoca las sesiones de sus gestores y les impide iniciar o renovar sesión mientras siga desactivada.

#### Scenario: Desactivar una organización con un gestor conectado
- **WHEN** el administrador desactiva una organización cuyo gestor tiene una sesión abierta
- **THEN** ese gestor ya no puede renovar su sesión ni volver a iniciarla

#### Scenario: Reactivar una organización
- **WHEN** el administrador reactiva una organización desactivada
- **THEN** sus gestores pueden volver a iniciar sesión

### Requirement: Operaciones de organizaciones restringidas al administrador
El sistema SHALL permitir el alta, el listado, la activación y la desactivación de organizaciones solo al rol `administrador`.

#### Scenario: Acceso de otro rol
- **WHEN** un voluntario o un gestor intenta dar de alta, listar, activar o desactivar organizaciones
- **THEN** el sistema responde 403

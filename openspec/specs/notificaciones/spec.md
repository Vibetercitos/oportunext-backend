# notificaciones Specification

## Purpose
Entregar al voluntario un correo por cada cambio de estado de su postulación, garantizando un solo envío aunque el procesamiento se reintente.

## Requirements

### Requirement: Correo por cambio de estado de postulación
El sistema SHALL enviar un correo al voluntario cada vez que el estado de una de sus postulaciones cambia.

#### Scenario: Cambio de estado notificado
- **WHEN** una postulación cambia de estado
- **THEN** el sistema encola el envío de un correo al voluntario con el nuevo estado

### Requirement: Un solo envío por cambio de estado
El sistema SHALL garantizar que un mismo cambio de estado genere como máximo un correo, aunque el procesamiento del envío se reintente, y SHALL volver a intentar el envío de un aviso cuya entrega falló y que nunca se envió.

#### Scenario: Reintento de procesamiento no duplica el correo
- **WHEN** el procesamiento de un envío se reintenta después de una falla
- **THEN** el voluntario recibe un solo correo por ese cambio de estado, no uno por cada intento

#### Scenario: Reintento tras una falla de entrega
- **WHEN** el proveedor de correo falla al entregar un aviso y la cola reintenta el procesamiento
- **THEN** el sistema vuelve a enviar el aviso, en lugar de descartarlo como duplicado

### Requirement: Transporte de correo configurable
El sistema SHALL poder entregar los correos por SMTP o por un proveedor con API HTTP (Brevo), elegido por configuración, sin cambiar el contenido de los correos.

#### Scenario: Aviso enviado por el proveedor con API HTTP
- **WHEN** el transporte configurado es el proveedor con API HTTP y una postulación cambia de estado
- **THEN** el worker entrega el aviso al voluntario por la API del proveedor, con el mismo asunto y texto que por SMTP

#### Scenario: El proveedor rechaza el envío
- **WHEN** el proveedor responde con un error al enviar un aviso
- **THEN** el envío falla sin registrar el destinatario ni el contenido, y se reintenta como cualquier otra falla de entrega

#### Scenario: Falta la credencial del proveedor
- **WHEN** el sistema arranca con el transporte del proveedor con API HTTP y sin su clave de API
- **THEN** la validación del entorno falla y el sistema no arranca

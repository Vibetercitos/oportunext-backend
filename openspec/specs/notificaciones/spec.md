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
El sistema SHALL garantizar que un mismo cambio de estado genere como máximo un correo, aunque el procesamiento del envío se reintente.

#### Scenario: Reintento de procesamiento no duplica el correo
- **WHEN** el procesamiento de un envío se reintenta después de una falla
- **THEN** el voluntario recibe un solo correo por ese cambio de estado, no uno por cada intento

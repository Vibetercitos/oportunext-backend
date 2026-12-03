# Propuesta: onboarding de primer ingreso

## Why

La guía del frontend necesita distinguir el primer ingreso y recuperar el avance aunque la persona cambie de sesión o navegador. Hoy la API no conserva ese estado ni ofrece una forma de reconocer los hitos de cada recorrido.

## What Changes

- Añadir una API autenticada para consultar y actualizar la guía de voluntarios y gestores de organizaciones habilitadas.
- Guardar el avance por cuenta, rol y, para gestores, organización activa; reservar la bienvenida una sola vez y permitir omitir o retomar sin perder pasos.
- Reconocer los hitos ya confirmados por Perfiles y Convocatorias, sin editar perfiles, publicar convocatorias ni cambiar permisos.
- Coordinar el contrato y la activación con el [cambio hermano de frontend](../../../../../oportunext-frontend/openspec/changes/archive/2026-12-03-add-onboarding-primer-ingreso/proposal.md).

## Capabilities

### New Capabilities

- `onboarding`: elegibilidad, progreso persistente, conciliación y finalización de la guía por rol.

### Modified Capabilities

Ninguna. Se reutilizan las reglas vigentes de identidad, organización, perfiles y convocatorias sin cambiar sus contratos públicos.

## Impact

- Nuevo módulo y migración aditiva; lecturas mediante contratos internos de Identidad, Perfiles y Convocatorias.
- Nuevos endpoints privados para la SPA, sin cambios en login, registro ni alta de organizaciones.
- Despliegue del backend antes de activar el panel de frontend.

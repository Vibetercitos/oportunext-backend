# Proposal

## Why

RF-11 de [la arquitectura](../../../../oportunext-arquitectura/docs/arquitectura.md) pide métricas de difusión, postulaciones, aceptación, perfiles demandados, abandono y efectividad del matching para gestores y administradores. Hoy existen conteos puntuales y registros de recomendaciones, pero no un módulo de reportes ni captura de vistas. El equipo decidió entregar las seis áreas juntas, con las definiciones del `design.md` de este change.

## What Changes

- Registrar cada apertura completada del detalle de una oportunidad y cada salida hacia el sitio oficial de una oportunidad externa. La vista total cuenta cada apertura; el visitante único es una estimación por navegador con identificador aleatorio de 30 días.
- Guardar el origen y la recomendación concreta de una postulación. Solo una postulación hecha en el recorrido directo desde esa recomendación se atribuye al matching; el backend valida dueño y convocatoria.
- Exponer reportes agregados por rango de fechas en `America/Lima`: el gestor ve únicamente su organización y el administrador ve la plataforma y cada organización.
- Separar oportunidades nativas y externas. Las externas tienen vistas y salidas al sitio oficial, pero no postulaciones ni tasas internas.
- Mostrar demanda declarada mediante causas y habilidades de las convocatorias nativas publicadas; llamar «tasa de retiro» al indicador de postulaciones retiradas.
- Entregar la UI hermana en `oportunext-frontend/openspec/changes/add-metricas-rf11/`.

## Capabilities

### New Capabilities

- `metricas`: captura de eventos y consultas agregadas de RF-11 con autorización por rol y organización.

### Modified Capabilities

- `postulaciones`: origen y vínculo validado con una recomendación al postular.
- `convocatorias/busqueda`: captura de vista tras mostrar el detalle y de salidas oficiales de oportunidades externas.

## Impact

- Migraciones versionadas para eventos de vistas/salidas y columnas de atribución de `applications`.
- Módulo `metrics` con casos de uso y puertos; adaptadores de consulta SQL de solo lectura sobre tablas de otros módulos, conforme a CQS. La escritura de atribución permanece en Postulaciones.
- Endpoints de captura con límite de intentos y endpoints privados de reportes. No se necesita una cola ni una tabla de agregados para la primera versión.
- Los eventos solo existen desde el despliegue de la captura. Los reportes deben informar `availableFrom` y no representar periodos sin medición como cero observado.

## Fuera de alcance

- Alcance en redes sociales, búsquedas que no abrieron el detalle y abandono del recorrido antes de postular.
- Resultados reales de participación y horas realizadas después de una aceptación.
- Reconstruir vistas o atribuciones históricas que nunca se registraron.

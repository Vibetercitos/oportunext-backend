# Tasks

## 1. Datos y captura

- [x] 1.1 Migración versionada de `opportunity_views`, `external_outbound_clicks` y `applications.source`/`recommendation_id`, con claves, CHECKs e índices; probar `migration:run` y `migration:revert`.
- [ ] 1.2 Puerto y adaptador de captura de vistas con identificador aleatorio de navegador de 30 días, clave derivada, `eventId` idempotente y endpoint público limitado por IP. Pruebas de apertura, recarga, reintento, oportunidad invisible y visitante sin sesión.
- [x] 1.3 Captura de clic al sitio oficial solo para oportunidades externas, idempotente y sin datos personales. Prueba e2e del endpoint, la deduplicación y el reporte separado.
- [ ] 1.4 Ampliar `ApplyUseCase` y el contrato de postulación para `source` y `recommendationId`; validar dueño, oportunidad y clic, conservar compatibilidad con clientes anteriores. Pruebas unitarias y e2e de atribución válida, ajena, de otra oportunidad y repetida.

## 2. Reportes

- [x] 2.1 Casos de uso y puertos de `metrics` para rangos locales en `America/Lima`, denominadores nulos y separación nativa/externa. Pruebas de límites de fecha y fórmulas.
- [x] 2.2 Adaptadores SQL CQS para vistas/visitantes, postulaciones/aceptación/retiro, demanda declarada y embudo del matching. Pruebas con datos cruzados de varias organizaciones y cambios de estado posteriores.
- [x] 2.3 Endpoints de gestor y administrador con autorización de rol y alcance; e2e de gestor ajeno, administrador y usuario voluntario. La primera versión no expone desgloses de atributos personales de voluntarios.
- [x] 2.4 Devolver metadatos de cobertura temporal (`availableFrom`) y distinguir «sin medición» de cero. Prueba de datos anteriores al despliegue.

## 3. Cierre

- [x] 3.1 Implementar limpieza diaria de vistas y salidas mayores a 12 meses y validar el rango máximo de 90 días dentro de los últimos 12 meses; registrar `availableFrom` en la migración.
- [ ] 3.2 Ejecutar lint de arquitectura, pruebas unitarias/e2e, build y revisar el plan SQL de los agregados con datos representativos.
- [ ] 3.3 Verificar los contratos con el change hermano del frontend y actualizar la documentación de RF-11 al desplegar.

# Design

## Decisiones de producto

Las decisiones 1–19 acordadas para RF-11 son la fuente de este diseño. Primer lanzamiento: las seis áreas juntas; gestor limitado a su organización y administrador con alcance global; últimos 30 días por defecto y rango seleccionable; `America/Lima`; oportunidades externas separadas; consultas al abrir el panel; desgloses de características de voluntarios con grupos de menos de cinco personas ocultos.

## Fórmulas y cohortes

Los parámetros `from` y `to` son fechas locales inclusivas. El backend los convierte a un intervalo UTC semiabierto `[inicio de from, inicio del día siguiente a to)` en `America/Lima`. La respuesta devuelve el intervalo interpretado y la fecha de cálculo. Una tasa sin denominador es `null` y la UI muestra «Sin datos».

| Indicador | Fórmula y fecha que selecciona la cohorte |
|---|---|
| Vistas | Número de eventos de detalle mostrado, por `viewed_at`. Cada nueva apertura cuenta, también una recarga. Reintentar el mismo envío no crea otra vista. |
| Visitantes únicos estimados | `COUNT(DISTINCT visitor_key)` de esas vistas. La clave representa un navegador durante 30 días, no una persona verificada. En rangos mayores a 30 días un mismo navegador puede contarse más de una vez. |
| Postulaciones enviadas | Número de `applications` nativas por `created_at`, incluso si su estado actual es `withdrawn`. |
| Tasa de aceptación | Entre postulaciones creadas en el rango: `accepted / (accepted + rejected)` según el estado **actual**. Pendientes y retiradas no entran al denominador. |
| Tasa de retiro | Entre postulaciones creadas en el rango: `withdrawn / todas las enviadas`, según el estado **actual**. Se etiqueta «tasa de retiro», no «abandono». |
| Demanda declarada | Frecuencia de causa y habilidad en convocatorias nativas con `published_at` en el rango. Cada convocatoria aporta una vez por causa y una vez por habilidad normalizada. Se leen los campos actuales, por lo que una edición puede cambiar un periodo pasado. No se usan atributos de postulantes. |
| Impresiones de matching | Filas de `recommendations` por `created_at` en el rango. Una oportunidad mostrada de nuevo genera otra impresión. |
| Clics de matching | Impresiones de esa cohorte con `clicked_at` no nulo; solo se guarda el primer clic. `CTR = clics / impresiones`. |
| Postulaciones atribuidas | Aplicaciones cuyo `recommendation_id` apunta a una impresión de esa cohorte; cada postulación se cuenta una vez. `conversión a postulación = postulaciones atribuidas / clics`, si hay clics. |
| Aceptaciones atribuidas | Postulaciones atribuidas cuyo estado actual es `accepted`. `conversión a aceptación = aceptadas atribuidas / postulaciones atribuidas`. |
| Salidas externas | Número de eventos de clic al sitio oficial por `clicked_at`, solo de oportunidades externas. No se confunden con postulaciones internas. |

Las tasas de aceptación, retiro y aceptación atribuida pueden variar después de cerrar un rango, porque muestran el estado actual de una cohorte histórica. Si se necesita una serie de decisiones ocurridas cada día, se agregará historial de estados en otro change; `updated_at` no permite reconstruir todas las transiciones.

## Captura y persistencia

`POST /opportunities/:id/views` se envía una vez después de renderizar correctamente el detalle. Acepta un `eventId` UUID para deduplicar reintentos; el servidor valida que la oportunidad sea visible. No registra vistas de errores ni precargas que no rendericen la página. El límite general por IP protege el endpoint público. Las cifras siguen siendo estimaciones de uso de la SPA, no una medición inmune a automatización.

El navegador genera un identificador aleatorio opaco con `crypto.randomUUID()` y lo conserva durante 30 días desde su creación. Lo envía en el cuerpo del evento con o sin sesión. El servidor guarda en `opportunity_views` una clave derivada con secreto del servidor, nunca el identificador crudo ni la IP. Se evita depender de cookies de terceros: el cliente API actual omite credenciales para rutas distintas de sesión. «Único» significa navegador estimado. La tabla guarda `id` (eventId), `opportunity_id`, `visitor_key` y `viewed_at`, con índices por oportunidad/fecha y clave/fecha. Un identificador nuevo al expirar o borrar datos puede contar el mismo navegador de nuevo.

`POST /opportunities/:id/outbound-clicks` registra un clic en el enlace oficial de una oportunidad externa, también con `eventId` idempotente. Guarda `id`, `opportunity_id` y `clicked_at`; no guarda la URL visitada ni datos de la persona. El frontend envía el evento antes de abrir la URL oficial sin bloquear la navegación si falla el registro.

`applications` suma `source` (`search`, `map`, `recommendation`, `organization_profile`, `direct`; `direct` por defecto para clientes anteriores) y `recommendation_id` nullable, FK a `recommendations`. Si `source = recommendation`, el ID es obligatorio. El caso de uso comprueba en la misma operación que la recomendación pertenece al voluntario, corresponde a esa convocatoria y fue abierta. Si falla, no crea la postulación. Otros orígenes deben llevar `recommendation_id = null`. No se aplica una ventana de atribución de 14 días: la UI solo conserva el contexto durante el recorrido directo desde la tarjeta recomendada al detalle y la postulación. El servidor valida el vínculo, no puede demostrar por sí solo el recorrido visual.

## API de reportes

- `GET /metrics/organization?from=YYYY-MM-DD&to=YYYY-MM-DD`: solo gestor; el `orgId` sale del actor, nunca de un parámetro del cliente.
- `GET /metrics/admin?from=YYYY-MM-DD&to=YYYY-MM-DD`: solo administrador; totales de plataforma y segmentos `native`/`external`. La interfaz obtiene la lista de organizaciones del endpoint administrativo existente y consulta cada desglose con la ruta siguiente.
- `GET /metrics/admin/organizations/:id?from=YYYY-MM-DD&to=YYYY-MM-DD`: solo administrador; desglose de una organización.

Los reportes devuelven conteos, numeradores, denominadores y tasas calculadas por el servidor, además de `from`, `to`, `calculatedAt` y `availableFrom` por familia de datos. Las cifras de vistas, visitantes y atribución anteriores al despliegue se señalan como «sin medición». Los datos personales no se devuelven. Los desgloses por características de voluntarios con menos de cinco personas se suprimen; el primer diseño de «perfiles demandados» usa solo requisitos de convocatorias y no necesita ese desglose.

## Arquitectura y rendimiento

`metrics/application` define casos de uso y puertos de lectura/captura. Los adaptadores TypeORM realizan consultas SQL agregadas; pueden usar JOIN de solo lectura con tablas de otros módulos. La escritura de `applications` sigue dentro de Postulaciones. Los eventos de vista y salida son propiedad de Métricas. Los endpoints validan rol y alcance en backend. Se crean índices para los filtros por fecha/convocatoria/organización y se mide el p95 antes de considerar tablas agregadas o procesamiento asíncrono.

## Parámetros operativos

- Los eventos individuales de vistas y salidas, incluida la clave derivada del visitante, se conservan 12 meses. Una tarea diaria los elimina al vencer; no elimina postulaciones ni recomendaciones, que son registros de negocio. El identificador del navegador vence a los 30 días y se borra localmente al vencer.
- Cada consulta acepta hasta 90 días calendario y solo fechas dentro de los últimos 12 meses. El rango predeterminado son los últimos 30 días. Los rangos de más de 30 días muestran visitantes únicos estimados con la advertencia sobre rotación del identificador.
- La migración registra el inicio de captura (`availableFrom`) por entorno para vistas, salidas y atribución. Las impresiones y clics de recomendaciones ya existentes conservan su cobertura histórica propia.

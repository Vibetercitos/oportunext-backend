# Diseño técnico: API de onboarding

## Context

La [propuesta](proposal.md) y la [spec](specs/onboarding/spec.md) complementan el [diseño del frontend](../../../../../oportunext-frontend/openspec/changes/archive/2026-12-03-add-onboarding-primer-ingreso/design.md). Hoy el `Actor` contiene `userId`, `role` y `orgId`; la cuenta tiene fecha de creación, pero no hay historial de primeras visitas al inicio. `GetOwnProfile` obtiene su indicador del dominio de Perfiles. Convocatorias distingue borradores, publicaciones vigentes y convocatorias cerradas o dadas de baja.

## Goals / Non-Goals

**Objetivos:** ofrecer un contrato que pueda simularse en el frontend antes del despliegue, aislar el avance por cuenta y resolver transiciones concurrentes en Postgres.

**Fuera de alcance:** registrar páginas visitadas en general, llevar estado de la guía en el JWT, modificar recursos de otros módulos o convertir la guía en un requisito de acceso.

## Decisions

### 1. Alcance y fuentes de lectura

Crear `OnboardingModule`, con casos de uso que reciban `Actor`. Exponer desde Identidad una lectura acotada para validar cuenta activa, rol actual, afiliación vigente, organización activa y fecha de creación; no confiar solo en una afiliación de un token todavía válido. Replicar las guardas y el formato de errores existentes, no las reglas de otros módulos.

Perfiles aporta un booleano basado en el mismo cálculo que `GET /perfil` (sin perfil: `false`). Convocatorias aporta una consulta de existencia acotada a la organización, sin paginación ni carga de imágenes; considera `draft` y `published` vigente con la fecha local de Lima, igual que «Mis convocatorias». Los hitos ya confirmados no se revocan si cambian los datos después. Se prefieren estos puertos de lectura a replicar reglas en el controlador o hacer llamadas HTTP entre módulos.

### 2. Contrato de integración

Ambas rutas son privadas. `GET /onboarding/me` es una consulta sin escrituras. `POST /onboarding/me/actions` recibe exclusivamente `{ "action": "…" }` y devuelve el estado confirmado con HTTP 200, incluso para una reserva ya concedida. Todas las respuestas exitosas incluyen `role`, `status`, `welcomeEligible`, `completionPending` y `steps`. Solo la respuesta de `claim_welcome` añade `welcomeGranted`, que indica si **esa solicitud** ganó la reserva; el frontend no abre la bienvenida por haber leído `welcomeEligible`.

| Acción | Alcance y efecto |
|---|---|
| `claim_welcome` | Ambos roles. Reserva únicamente si el estado es `not_started`, no hay reserva y la cuenta es elegible por el corte. No inicia la guía. |
| `start` / `resume` | Ambos roles. Abre el recorrido en servidor, conserva pasos y concilia hitos. No reabre un recorrido terminado. |
| `dismiss` | Ambos roles. Cambia a `dismissed` sin borrar pasos, salvo que ya haya terminado. |
| `reconcile` | Ambos roles. Refresca hitos si el recorrido está `in_progress`; si está omitido, solo `resume` lo reanuda. |
| `explore` | Voluntario. La SPA lo emite tras abrir la búsqueda desde la guía; completa `explore_opportunities`. |
| `review_organization` / `skip_organization_review` | Gestor. Resuelve `organization_profile` como `completed` u `omitted`; prevalece la primera resolución confirmada. |
| `acknowledge_completion` | Ambos roles. Al pulsar «Continuar», confirma que vio el cierre. Solo cambia `completionPending`, no reabre el recorrido. |

Las acciones de paso solo cambian un recorrido en curso y concilian también los hitos del rol; si llega una acción tardía tras omitir o completar, se devuelve el estado vigente sin reabrirlo. Cuando todos los pasos están resueltos, se guardan los pasos y `completed` en la misma operación. `completionPending` permite mostrar el cierre al regresar desde un formulario o al retomar manualmente, pero no dispara una nueva bienvenida.

Ejemplo: primera consulta de un voluntario elegible.

```json
{"role":"volunteer","status":"not_started","welcomeEligible":true,"completionPending":false,"steps":{"volunteer_profile":"pending","explore_opportunities":"pending"}}
```

Ejemplo: gestor termina al retomar con un borrador existente y la revisión ya omitida.

```json
{"role":"manager","status":"completed","welcomeEligible":false,"completionPending":true,"steps":{"organization_profile":"omitted","first_opportunity":"completed"}}
```

Ejemplo: consulta de una cuenta anterior al corte; aún puede usar `start`.

```json
{"role":"volunteer","status":"not_started","welcomeEligible":false,"completionPending":false,"steps":{"volunteer_profile":"pending","explore_opportunities":"pending"}}
```

Una reserva ganadora devuelve el primer ejemplo con `welcomeEligible: false` y `welcomeGranted: true`; una repetida devuelve `welcomeGranted: false`. Estados posibles: `not_started`, `in_progress`, `dismissed`, `completed`. Pasos: `pending`, `completed` y `omitted` solo para `organization_profile`. Usar el sobre de error existente: `401` sin sesión válida, `403` si el actor no es elegible o intenta una acción de otro rol, `400` ante una acción desconocida, un cuerpo inválido o campos adicionales. Fallos de persistencia o de lectura se devuelven como errores de servidor, no como progreso confirmado. El controlador no recibe identificadores de usuario ni de organización.

### 3. Persistencia y concurrencia

Migración aditiva para `onboarding_progress`, con clave única por cuenta, rol y ámbito de organización. En Postgres usar índices únicos parciales para separar la fila de voluntario sin organización de las filas de gestores con organización, con restricción de coherencia entre rol y ámbito. Guardar estado, resultados de pasos y marcas de reserva, finalización y confirmación del cierre. La ausencia de fila equivale a `not_started`. Usar entidad ORM, mapper y adaptador de repositorio; las transiciones viven en el dominio, no en la entidad ORM.

Reutilizar el gestor transaccional del proyecto. Para una acción que muta, resolver los hitos por puertos de lectura, inicializar la fila de forma segura ante conflicto y aplicar la transición con la fila bloqueada. La restricción única más la transición serializada evitan reservas dobles y sobrescrituras entre pestañas. Mantener progresos confirmados de forma monotónica en vez de aceptar que el cliente sobrescriba el estado completo.

## Risks / Trade-offs

- **Cuentas anteriores al despliegue, sin historial de visitas** → comparar `createdAt` con `ONBOARDING_WELCOME_FROM` en UTC (`>=`); sin corte configurado, solo acceso manual. No crear filas retroactivamente ni usar almacenamiento local como fuente de verdad.
- **Respuesta perdida tras reservar** → no volver a conceder la bienvenida; «Primeros pasos» queda disponible manualmente. Las demás acciones devuelven el estado confirmado en reintentos.
- **La API de guía falla tras guardar un recurso** → devolver error solo en onboarding; la SPA reintenta esa operación y no vuelve a guardar el perfil o publicar.

## Migration Plan

1. Ejecutar la migración versionada desde `src/migrations/` y desplegar la API con `synchronize` desactivado. Configurar el corte UTC acordado con frontend.
2. En paralelo, desarrollar la SPA con MSW a partir de este contrato. Poner ambos cambios en un entorno de prueba y, tras verificar ambos roles y una cuenta anterior al corte, activar el panel según el [plan de frontend](../../../../../oportunext-frontend/openspec/changes/archive/2026-12-03-add-onboarding-primer-ingreso/design.md#migration-plan).
3. Para revertir la experiencia, desactivar el panel sin borrar datos ni revertir la migración; mantener operativas las rutas de negocio.

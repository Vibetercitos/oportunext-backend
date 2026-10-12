# Design

## Context

Depende de `convocatorias/publicacion` (reutiliza el caso de uso `DarDeBajaConvocatoria` que esa capability expone como puerto público, no escribe su tabla directo) y de `identidad` (rol `administrador`).

## Goals / Non-Goals

**Goals:**
- Que "dar de baja por denuncia" y "dar de baja directa del administrador" compartan la misma operación de `convocatorias/publicacion`, con solo el origen distinto.
- Que el conteo de denuncias pendientes para el ocultamiento automático sea consistente aunque lleguen varias denuncias casi al mismo tiempo.

**Non-Goals:**
- Notificar al gestor por correo cuando su convocatoria es denunciada u oculta (el spec solo exige que lo vea en pantalla al entrar, no un correo — eso quedaría para un change futuro si se pide).

## Decisions

### Denuncia y resolución en una tabla propia, convocatoria solo referenciada
`denuncias` es una tabla de este módulo; no agrega columnas a `convocatorias` salvo las que ya expone `convocatorias/publicacion` (`status`, `baja_motivo`, `baja_origen`).

**Por qué:** mantiene el límite hexagonal — moderación es dueña de "quién denunció qué y por qué", convocatorias sigue siendo dueña de su propio estado. La resolución de una denuncia llama al caso de uso de baja de `convocatorias/publicacion`, no escribe esa tabla directamente.

### Ocultamiento automático contado con el mismo índice único de la denuncia
El conteo de "3 denuncias pendientes" se hace con un `COUNT` transaccional después de insertar la denuncia (dentro de la misma transacción que garantiza la unicidad `(convocatoria_id, voluntario_id)`), no con un contador desnormalizado aparte.

**Por qué:** un contador desnormalizado (`pendingReportsCount` en `convocatorias`) podría desincronizarse si una denuncia se inserta sin actualizar el contador en la misma transacción. Contar directamente sobre `denuncias` dentro de la transacción de inserción es más simple y no puede desincronizarse, al costo de un `COUNT` adicional por denuncia (aceptable al volumen del piloto).

## Riesgos / Trade-offs

- **[Riesgo]** Dos denuncias casi simultáneas podrían ambas ver "2 pendientes" antes del ocultamiento y ninguna dispare la tercera → **[Mitigación]** el `COUNT` + la decisión de ocultar corren dentro de la misma transacción que inserta la denuncia, con el nivel de aislamiento por defecto de Postgres (read committed) alcanza porque el índice único ya serializa inserciones de la misma convocatoria por voluntarios distintos uno a la vez a nivel de fila, no de tabla — si en pruebas de carga se detecta una condición de carrera real, se puede subir a `SELECT ... FOR UPDATE` sobre la convocatoria.

## Migration Plan

1. Migración TypeORM: tabla `denuncias` con índice único `(convocatoria_id, voluntario_id)`.
2. Sin datos previos que migrar.
3. Rollback: `npm run migration:revert`.

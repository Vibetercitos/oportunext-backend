# Design

## Context

Depende de `convocatorias/publicacion` (reutiliza el caso de uso `DarDeBajaConvocatoria` que esa capability expone como puerto público, no escribe su tabla directo) y de `identidad` (rol `administrador`).

## Goals / Non-Goals

**Goals:**
- Que "dar de baja por denuncia" y "dar de baja directa del administrador" compartan la misma operación de `convocatorias/publicacion`, con solo el origen distinto.
- Que ninguna cantidad de denuncias, por sí sola, saque de circulación una convocatoria: la decisión siempre es del administrador.

**Non-Goals:**
- Notificar al gestor por correo cuando su convocatoria es denunciada (el spec solo exige que vea el motivo en pantalla si se da de baja; un correo quedaría para un change futuro si se pide).
- Ocultar una convocatoria automáticamente al acumular denuncias.

## Decisions

### Denuncia y resolución en una tabla propia, convocatoria solo referenciada
`denuncias` es una tabla de este módulo; no agrega columnas a `convocatorias` salvo las que ya expone `convocatorias/publicacion` (`status`, `baja_motivo`, `baja_origen`).

**Por qué:** mantiene el límite hexagonal — moderación es dueña de "quién denunció qué y por qué", convocatorias sigue siendo dueña de su propio estado. La resolución de una denuncia llama al caso de uso de baja de `convocatorias/publicacion`, no escribe esa tabla directamente.

### Sin ocultamiento automático por denuncias acumuladas
Una convocatoria denunciada sigue visible hasta que el administrador confirma una denuncia o la da de baja. Las denuncias solo alimentan la bandeja del administrador.

**Por qué:** el registro de voluntarios no verifica el correo, así que una sola persona podría crear varias cuentas y ocultar cualquier convocatoria al alcanzar el umbral. Sin ocultamiento automático, crear cuentas falsas solo agrega denuncias a la bandeja; no tiene efecto sobre la convocatoria.

**Alternativa descartada:** ocultar con 3 denuncias pendientes y exigir correo verificado para denunciar. Cerraría la vía de abuso, pero obligaría a cambiar `identidad`, `moderacion` y dos specs del frontend. Se puede retomar después del piloto junto con la verificación de correo.

## Riesgos / Trade-offs

- **[Riesgo]** Una convocatoria problemática sigue visible hasta que el administrador revisa sus denuncias → **[Mitigación]** solo publican organizaciones piloto dadas de alta por el administrador, y la meta de revisión de denuncias es de 48 horas.
- **[Riesgo]** Denuncias malintencionadas → **[Mitigación]** una denuncia por voluntario y convocatoria, y la decisión final siempre es humana.

## Migration Plan

1. Migración TypeORM: tabla `denuncias` con índice único `(convocatoria_id, voluntario_id)`.
2. Sin datos previos que migrar.
3. Rollback: `npm run migration:revert`.

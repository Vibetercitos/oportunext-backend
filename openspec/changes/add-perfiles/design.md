# Design

## Context

Depende de `identidad` (ya implementable): el perfil pertenece a un `User` con `role = voluntario`. Usa AWS S3 para el CV, ya previsto en la arquitectura del MVP 1 (`mvp1-alcance-y-flujos.md`, sección 6).

## Goals / Non-Goals

**Goals:**
- Que "perfil completo" sea una verdad única, calculada igual en todos lados (no duplicar la regla en frontend y backend de forma que puedan desincronizarse).
- Subir el CV sin que un PDF grande pase por la memoria del proceso Node.

**Non-Goals:**
- Versionado de CVs (solo el vigente, sin historial).
- Validar el contenido del CV (solo tipo de archivo y tamaño).

## Decisions

### Perfil completo como campo calculado, no almacenado
`isComplete` se calcula en el caso de uso de lectura (`district/department`, `availability` y `modality` presentes), no se guarda como columna.

**Por qué:** son 3 columnas de la misma fila — calcularlo al leer es una comparación trivial. Guardarlo aparte abre la puerta a que quede desincronizado si se edita el perfil sin pasar por el caso de uso correcto.

### Subida de CV con URL prefirmada de S3
El backend genera una URL prefirmada de subida (PUT) con expiración corta; el cliente sube el PDF directo a S3. El backend solo guarda la key resultante tras confirmar la subida.

**Por qué:** evita que un PDF de varios MB pase por la memoria del proceso Node del backend. Es el patrón estándar para subir archivos a S3 desde un cliente sin exponer credenciales de AWS.

**Alternativa descartada:** proxy de subida (el cliente sube al backend, el backend reenvía a S3). Más simple de implementar pero carga innecesariamente al backend con el tamaño del archivo; se descarta porque S3 ya soporta URLs prefirmadas sin ese costo.

### Habilidades e intereses como arrays de texto
`skills` e `interests` son `text[]` (arrals de string), no una tabla de catálogo normalizada.

**Por qué:** el MVP 1 no tiene un catálogo cerrado de habilidades/intereses (el voluntario escribe libremente) ni los usa para filtrar en la búsqueda (eso lo hacen área/modalidad/horario/ubicación, no habilidades). Una tabla normalizada sería una abstracción sin caso de uso todavía — el Matching IA del MVP 2 es quien eventualmente necesitaría estructurarlos, y ese es trabajo de otro change.

## Riesgos / Trade-offs

- **[Riesgo]** El cliente confirma una subida a S3 que en realidad falló o quedó corrupta → **[Mitigación]** el backend verifica que el objeto exista en S3 (`HEAD`) antes de guardar la key como CV vigente.
- **[Riesgo]** URL prefirmada de subida interceptada permite subir un archivo arbitrario a esa key → **[Mitigación]** expiración corta (ej. 5 min) y la key incluye el `userId`, limitando el radio de daño a esa misma carpeta del propio usuario.

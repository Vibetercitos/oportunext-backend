# Proposal

## Why

Sin convocatorias publicadas no hay nada que buscar ni postular: es la base de la demo del MVP 1 (paso 2: el gestor publica una convocatoria presencial en Cusco y confirma el marcador en el mapa) y de las capabilities `convocatorias/busqueda`, `postulaciones` y `moderacion`. Ver `docs/mvp1-alcance-y-flujos.md` (F3) en `oportunext-arquitectura`.

## What Changes

- El gestor de una organización piloto crea una convocatoria con título, descripción, requisitos, **categoría** (una de las 6 del design system), **habilidades deseadas**, modalidad, horario, fechas, cupos y ubicación.
- Puede **guardarla como borrador** y completarla después, como en el mock "Nueva convocatoria". Al **publicarla**, se exigen todos los datos y queda visible al instante, sin aprobación previa.
- **Ubicación** de las presenciales e híbridas: el gestor elige departamento, provincia y distrito (ubigeo del INEI) y escribe la dirección. Con el botón **"Ubicar"**, el sistema la geocodifica con OpenStreetMap (Nominatim), y el gestor confirma o mueve el marcador. Las virtuales no tienen ubicación.
- **Imágenes:** una principal (opcional) y una galería, subidas directamente a Cloudinary con una firma del backend.
- **"Mis convocatorias":** el gestor ve las de su organización en todos sus estados, con el motivo si fue dada de baja.
- La convocatoria pasa a *cerrada* al llegar su fecha de cierre, sin intervención del gestor.
- La baja (por denuncia confirmada o por decisión directa del administrador) la ejecuta `moderacion` a través de un puerto público de este módulo.
- El administrador lista todas las convocatorias, en cualquier estado, para la sección "Convocatorias" del panel (`add-panel-admin` en el frontend).
- Se carga la división territorial del Perú (departamentos, provincias y distritos con su punto central) como dato de referencia, con endpoints para elegirla.

## Capabilities

### New Capabilities
- `convocatorias/publicacion`: borrador, publicación, edición, imágenes, ubicación geocodificada, "mis convocatorias", vencimiento, baja y listado del administrador.
- `ubicaciones`: división territorial del Perú (INEI) como dato de referencia, para elegir la ubicación de una convocatoria y para "cerca de mí" (`convocatorias/busqueda`).

### Modified Capabilities
(ninguna)

## Impact

- **Backend:** módulos nuevos `opportunity` y `location`. Depende de `identidad` (rol `manager` y su `orgId`, nombre de la organización).
- **Servicios externos:** Nominatim de OpenStreetMap para la geocodificación (ADR-015) y Cloudinary para las imágenes (ADR-017).
- **Puertos públicos** que usan otros módulos: `OpportunityPort` (`postulaciones`) y `OpportunityRemovalPort` (`moderacion`). `LocationPort` lo usa `convocatorias/busqueda`.
- **Frontend:** lo consumen `add-gestion-convocatorias`, `add-busqueda-convocatorias` y `add-panel-admin`, con la tabla «Contrato de la API» del `design.md`.

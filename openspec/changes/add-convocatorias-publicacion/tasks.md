# Tasks

## 1. Dominio y puertos

- [ ] 1.1 Crear entidad de dominio `Convocatoria` con sus transiciones de estado válidas (publicada → cerrada_vencida, publicada ↔ oculta_por_denuncias, * → dada_de_baja) y verificar con test unitario que una transición inválida lanza error de dominio
- [ ] 1.2 Definir los puertos `ConvocatoriaRepositoryPort` y `GeocodingPort`

## 2. Casos de uso (con tests de dominio)

- [ ] 2.1 Caso de uso "Publicar convocatoria" (valida datos obligatorios, geocodifica si es presencial/híbrida) y verificar con tests unitarios "publicación exitosa", "datos obligatorios incompletos", "dirección geocodificada", "convocatoria virtual sin ubicación"
- [ ] 2.2 Caso de uso "Editar convocatoria" (solo el gestor dueño) y verificar con tests unitarios "gestor edita su propia convocatoria" y "gestor intenta editar una convocatoria de otra organización"
- [ ] 2.3 Caso de uso "Cerrar por vencimiento" (job o chequeo al leer) y verificar con test unitario el escenario "convocatoria vencida"
- [ ] 2.4 Caso de uso "Dar de baja" (puerto público, usado también por `moderacion`) y verificar con test unitario el escenario "convocatoria dada de baja"

## 3. Persistencia (TypeORM)

- [ ] 3.1 Entidad TypeORM `ConvocatoriaOrmEntity` implementando `ConvocatoriaRepositoryPort`
- [ ] 3.2 Migración TypeORM para la tabla `convocatorias` (`npm run migration:generate -- src/migrations/AddConvocatoriasPublicacion`) y verificar con `npm run migration:run` + `npm run migration:revert`

## 4. Adaptadores de salida

- [ ] 4.1 Adaptador stub/fake de `GeocodingPort` para desarrollo y tests (el proveedor real se agrega en un change aparte cuando se elija), y verificar con test unitario que devuelve coordenadas deterministas

## 5. Adaptadores de entrada (HTTP)

- [ ] 5.1 `ConvocatoriaController`: `POST /convocatorias`, `PATCH /convocatorias/:id`, `GET /convocatorias/mias`, protegidos por el guard de rol `gestor`

## 6. Verificación de extremo a extremo

- [ ] 6.1 Test e2e: publicar convocatoria presencial → aparece en "mis convocatorias" como publicada, y verificar que pasa en CI (`npm run test:e2e`)
- [ ] 6.2 Test e2e: gestor de otra organización intenta editar → 403, y verificar que pasa en CI

## Workflow follow-up

- Archivar el change una vez revisado e implementado.
- Proponer un change separado para el adaptador real de geocodificación cuando se elija el proveedor.

# Tareas de implementación: API de onboarding

La [spec](specs/onboarding/spec.md) define el comportamiento y el [diseño](design.md#2-contrato-de-integración) es la referencia del contrato para la SPA y sus handlers MSW.

## 1. Elegibilidad y lecturas de negocio

- [x] 1.1 Exponer la lectura acotada de Identidad para validar al actor, afiliación, estado activo y fecha de creación. Añadir `ONBOARDING_WELCOME_FROM` a la configuración y documentarlo en `.env.example`; verificar con pruebas cuentas anteriores, iguales y posteriores al corte, ausencia de corte y actor con afiliación desactualizada.
- [x] 1.2 Exponer un puerto de completitud desde Perfiles y uno de existencia desde Convocatorias. Verificar en pruebas que la completitud coincide con `GET /perfil` y que la consulta acepta borradores y publicaciones vigentes de la organización correcta, no convocatorias cerradas ni dadas de baja.

## 2. Dominio y persistencia

- [x] 2.1 Implementar el modelo de cada rol y sus transiciones. Añadir pruebas unitarias de reserva, inicio, omisión, reanudación, pasos específicos por rol, finalización monotónica, reintentos y confirmación de cierre.
- [x] 2.2 Crear la migración versionada de `onboarding_progress` con índices únicos parciales y consistencia de alcance. Verificar en Postgres que la migración aplica y revierte, que impide duplicados y que admite ámbitos distintos para el mismo gestor.
- [x] 2.3 Implementar el puerto de persistencia con repositorio TypeORM, mapper y entidad ORM separada. Verificar contra Postgres que la inicialización concurrente no duplica filas, que una sola reserva gana y que un fallo revierte la transición y la finalización juntas.

## 3. Casos de uso y contrato HTTP

- [x] 3.1 Implementar consulta pasiva y aplicación transaccional de acciones, reutilizando los puertos de lectura. Verificar con pruebas de casos de uso que leer no muta, que retomar conserva pasos y concilia hitos, que omitir no borra progreso y que un error de lectura no devuelve un avance confirmado.
- [x] 3.2 Registrar el módulo y los dos endpoints privados con cuerpo y respuesta según el diseño. Añadir pruebas HTTP de `401`, `403` y `400`, aislamiento por cuenta y organización, ejemplos de ambos roles y cuenta anterior al corte; comprobar que solo `claim_welcome` devuelve `welcomeGranted`.

## 4. Integración con la SPA

- [x] 4.1 Ejecutar `npm run lint`, `npm test`, `npm run test:e2e` y `npm run build`; verificar que los tests HTTP y los handlers MSW del frontend usan los mismos campos, acciones y estados documentados.
- [x] 4.2 Verificar con ambos repositorios en el entorno de prueba: bienvenida única para una cuenta nueva, acceso manual para una cuenta anterior al corte, reanudación en otra sesión, perfil completo de voluntario y borrador de gestor. Comprobar que deshabilitar el panel no borra progreso ni afecta las rutas de negocio.

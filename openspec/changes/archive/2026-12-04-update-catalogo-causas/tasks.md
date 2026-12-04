# Tasks

## 1. Catálogo y dominios

- [x] 1.1 `shared/domain/cause.ts` (`CAUSES`, `toCause`) con pruebas; `OPPORTUNITY_CATEGORIES` reexporta `CAUSES`
- [x] 1.2 Perfil: intereses validados y traducidos con `toCause`; pruebas de dominio
- [x] 1.3 Organización: `causes` (0 a 3) con `category` como entrada y salida de compatibilidad; ORM, mappers, presentador y esquema; pruebas
- [x] 1.4 Matching sin `INTEREST_TO_CATEGORY`, `content-v1.1`; conjunto de evaluación con códigos y caso de animales

## 2. Migración

- [x] 2.1 `UnifyCauses`: traducción de intereses y `organizations.causes`; `down`; verificar con datos en la base local

## 3. Verificación

- [x] 3.1 e2e: intereses con código nuevo, viejo e inválido; rubro con `causes`, con `category` y con más de 3; recomendación de animales
- [x] 3.2 `npm run lint`, `npm run build`, `npm test`, `npm run test:e2e` y `npm run eval:matching` en verde

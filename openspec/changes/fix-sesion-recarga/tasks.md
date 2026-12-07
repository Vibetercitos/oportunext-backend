# Tasks

## 1. Reproducir

- [x] 1.1 Medir contra las APIs de development y producción: `POST /auth/refresh` y `POST /auth/logout` sin cuerpo responden 400; con `{}`, 401 y 204
- [x] 1.2 E2E que imitan al navegador (cookie sin cuerpo; sin cookie ni cuerpo) y verificar que fallan en CI sin el arreglo (400 en lugar de 200 y 401)

## 2. Arreglo

- [x] 2.1 `optionalRefreshTokenSchema` con `.default({})` en refresh y logout; verificar que un `refreshToken` con tipo inválido sigue respondiendo 400
- [x] 2.2 Revisar el resto de endpoints: ninguna otra llamada del frontend sin cuerpo apunta a un endpoint que valide el cuerpo
- [x] 2.3 Requisito del modo cookie en la spec de identidad

## Workflow follow-up

- CI en verde, PR a `develop`, release a `main`, verificar en producción que la sesión sobrevive a la recarga y archivar el change.

# Design

## Dónde viven los nombres

`users.first_name` y `users.last_name` (`varchar(80)`, nulos solo para las cuentas anteriores a este change que no tenían perfil y para el administrador sembrado sin nombre). La regla de formato es la misma que tenía el perfil: se recortan los espacios, se colapsan los repetidos y deben tener de 2 a 80 caracteres. Vive en el dominio de identidad (`domain/person-name.ts`).

## Cómo los usa el perfil sin escribir en otro módulo

- **Lectura:** `TypeOrmProfileRepository` carga la relación `user` que `ProfileOrmEntity` ya declara (JOIN de solo lectura) y pasa los nombres a `Profile.restore`. Así todos los consumidores del perfil (completitud al postular, vista del gestor, recomendaciones) ven los nombres de la cuenta sin cambios.
- **Escritura:** `IdentityModule` exporta el servicio `AccountNames` (`find(userId)` y `rename(userId, firstName, lastName)`). `ProfileModule` importa `IdentityModule` y lo usa desde `SaveOwnProfile` y `GetOwnProfile`. No hay ciclo: `IdentityModule` no depende de `ProfileModule`.
- **Dominio del perfil:** `firstName` y `lastName` pasan a ser datos de solo lectura (`setAccountName`), sin validación propia. `missingFields` los sigue incluyendo, porque sin nombre no se puede postular.

## Escritura doble durante la expansión

El perfil sigue guardando los nombres en `profiles.first_name` y `last_name`, copiados de la cuenta, hasta la contracción. Así, si hay que revertir el despliegue, el código anterior sigue encontrando los nombres en el perfil. `down` de la migración restaura `NOT NULL` en el perfil rellenando desde la cuenta.

## Compatibilidad del contrato

| Endpoint | Antes | Ahora |
|---|---|---|
| `POST /auth/register` | `{email, password, consentAccepted, consentVersion}` | + `firstName`, `lastName` obligatorios |
| `POST /admin/organizations` | `{name, managerEmail}` | + `managerFirstName`, `managerLastName` obligatorios |
| `GET /auth/me`, `POST /auth/login` | `user: {id, email, role, organization}` | + `firstName`, `lastName`, `needsName` |
| `PATCH /auth/me` | — | `{firstName, lastName}` → la sesión actualizada |
| `PUT /perfil` | `firstName`, `lastName` obligatorios | opcionales, ambos o ninguno; si llegan, renombran la cuenta |

Como zod descarta los campos desconocidos, el frontend nuevo funciona contra el backend actual. Por eso el frontend se despliega primero.

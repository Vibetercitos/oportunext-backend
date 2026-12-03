# Ramas y despliegues

| Rama | Railway | Entrada habitual |
| --- | --- | --- |
| `develop` | `development` | PR desde una rama de trabajo |
| `main` | `production` | PR desde `develop` |

1. Crea ramas `feat/*`, `fix/*`, `chore/*` o `docs/*` desde `develop` y abre un PR hacia `develop`.
2. CI ejecuta lint, pruebas, build y la política de ramas en cada PR. El backend también ejecuta los controles de seguridad.
3. Al fusionar en `develop`, CI vuelve a correr y, si pasa, despliega backend y worker en `development`.
4. Para publicar, abre un PR de `develop` hacia `main`. Al fusionarlo, CI vuelve a correr y, si pasa, despliega en `production`.
5. Para una corrección urgente, crea `hotfix/*` desde `main`, abre un PR hacia `main` y luego lleva ese cambio a `develop` mediante otro PR.

Los PR no despliegan. El job de despliegue comprueba que el commit llegó mediante un PR fusionado en la rama destino; un push directo no se publica. En `main`, la política de CI solo acepta PR desde `develop` o `hotfix/*`. GitHub no permite activar protección de ramas en este repositorio privado con el plan actual, por lo que un push directo todavía puede modificar la rama aunque no despliegue. Evita hacerlo; cuando el plan permita reglas, exige PR y checks en `main` y `develop`.

El job de despliegue usa el secreto `RAILWAY_TOKEN` del GitHub Environment correspondiente (`development` o `production`). Cada secreto debe ser un project token de Railway limitado a ese entorno. No uses el mismo token para ambos. El GitHub Environment `production` solo admite despliegues desde `main`. El proyecto Railway es `9d7541ae-9142-4849-a7fc-ad2ed6a18025`.

Las migraciones y la creación del primer administrador se ejecutan dentro del contenedor al arrancar. La base de producción es independiente de la de desarrollo.

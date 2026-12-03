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

Los PR no despliegan. Protege `main` y `develop` en GitHub: exige PR, checks de CI y bloquea pushes directos y force pushes. En `main`, la política de CI solo acepta PR desde `develop` o `hotfix/*`.

El job de despliegue usa el secreto `RAILWAY_TOKEN` del GitHub Environment correspondiente (`development` o `production`). Cada secreto debe ser un project token de Railway limitado a ese entorno. No uses el mismo token para ambos. El proyecto Railway es `9d7541ae-9142-4849-a7fc-ad2ed6a18025`.

Las migraciones y la creación del primer administrador se ejecutan dentro del contenedor al arrancar. La base de producción es independiente de la de desarrollo.

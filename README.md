# oXtunity — Backend

API de **oXtunity** («Multiplica tus oportunidades»; antes OportuNext), una plataforma que centraliza convocatorias de voluntariado y permite a los voluntarios buscarlas por área, modalidad, horario y ubicación, postular y hacer seguimiento, mientras las organizaciones publican y gestionan a sus postulantes desde un solo canal.

Proyecto del curso *Taller de Aplicaciones Sociales* (UNMSM, Grupo 4). El contexto completo del producto (MVP, alcance, flujos, ADRs y diagramas C4) vive en el repo [`oportunext-arquitectura`](https://github.com/Vibetercitos/oportunext-arquitectura) — léelo antes de implementar una feature nueva.

## Stack

- **NestJS** + TypeScript, arquitectura **hexagonal** (ports & adapters) — ver `openspec/` para las specs funcionales y [ADR-005](https://github.com/Vibetercitos/oportunext-arquitectura) para la justificación.
- **PostgreSQL** vía TypeORM, con migraciones versionadas (`synchronize` siempre desactivado — ver [`CI_CD.md`](./CI_CD.md)).
- Docker / Docker Compose para desarrollo local.
- Desplegado en **Railway**.

## Módulos del dominio (MVP 1)

| Módulo | Responsabilidad |
|---|---|
| Identidad | Registro, login, roles (voluntario, gestor, administrador) |
| Perfiles | Perfil del voluntario: habilidades, disponibilidad, ubicación, CV |
| Convocatorias | Publicación con geocodificación/mapa, búsqueda y filtros |
| Postulaciones | Postular, seguimiento, revisión de postulantes |
| Moderación | Denuncias de convocatorias (no incluye moderación previa) |

Fuera del MVP 1 (quedan para después): Matching IA, ingesta automática de convocatorias, métricas para el administrador.

## Desarrollo local

```bash
nvm use                                           # Node 24, la versión de .nvmrc
cp .env.example .env
docker compose -f docker-compose.dev.yml up -d   # levanta Postgres, Redis y Mailpit (correos en http://localhost:8025)
npm install
npm run migration:run                             # aplica migraciones pendientes
npm run seed:admin                                # crea el primer administrador (ADMIN_EMAIL / ADMIN_PASSWORD)
npm run start:dev
# en otra terminal, tras compilar: procesa avisos de cambios de estado
npm run build && npm run start:notifications
```

## Compilar y correr

```bash
# desarrollo
npm run start:dev

# producción
npm run build
npm run start:prod
```

## Tests

```bash
npm run test       # unitarios
npm run test:e2e   # end-to-end
npm run test:cov   # cobertura
```

La prueba de la cola de notificaciones se ejecuta cuando `REDIS_URL` está configurado; CI levanta Redis. El worker necesita PostgreSQL, Redis y SMTP configurados. En despliegues Railway debe existir un servicio separado para el worker con el comando `npm run start:notifications` y un servicio Redis; el CD actual solo despliega la API.

## Migraciones de base de datos

El sistema de migraciones (TypeORM, `synchronize: false` siempre) está documentado en detalle en [`CI_CD.md`](./CI_CD.md), incluyendo el flujo de trabajo, comandos y reglas para evitar drift de esquema.

## Especificaciones (OpenSpec)

Este repo usa [OpenSpec](https://github.com/Fission-AI/OpenSpec) para spec-driven development: antes de implementar una feature se escribe la propuesta y la spec en `openspec/`, se revisa, y recién después se implementa. Ver [`CLAUDE.md`](./CLAUDE.md) para el contexto que debe leer cualquier asistente de IA antes de tocar código.

## Docker

```bash
cp .env.example .env
docker compose up -d --build
```

## CI/CD

Ver [`CI_CD.md`](./CI_CD.md) y [`.github/workflows/`](./.github/workflows).

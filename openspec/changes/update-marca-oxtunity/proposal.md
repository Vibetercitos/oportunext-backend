# Proposal

## Why

El producto cambia de nombre: **OportuNext** pasa a ser **oXtunity** (*o-por-tunity*), con el dominio `oxtunity.com` y el lema «Multiplica tus oportunidades». Los correos que envía la API deben usar el nombre nuevo, igual que el frontend.

## What Changes

- Asuntos y textos de los correos de cuenta (primera contraseña, recuperación) y de los avisos de cambio de estado dicen oXtunity.
- Ejemplos de configuración (`MAIL_FROM`, `GEOCODING_USER_AGENT`) y documentación con el nombre y el dominio nuevos.

## Fuera de alcance

Identificadores técnicos que conservan `oportunext`: nombre del paquete y de los repos, base de datos y usuario de Postgres, carpetas de Cloudinary (`oportunext/...`), proyecto de Railway. Cambiarlos rompería despliegues y archivos existentes.

## Impact

- `account-emails.ts`, `status-email.ts` y sus pruebas; `.env.example`, `CI_CD.md`, README, CLAUDE.md y el propósito de las specs `identidad` y `organizaciones`.
- En Railway, `MAIL_FROM` y `GEOCODING_USER_AGENT` se actualizan a mano en cada entorno.

# Plan: poblar `scripts/` y atajos npm

> **Estado:** Implementado — commit `15ab682` (repo `ecomdelivery`).

## 1. Contexto

`ecomdelivery/scripts/` está vacío. El proyecto hermano `gs-ecom` tiene un conjunto de scripts de operación probados (dev, tests, backup/restore, deploy, monitoreo) y un receptor de backups. Este plan porta los aplicables a `ecomdelivery`, que es una app de una sola DB (sin multi-tenancy).

## 2. Objetivo y alcance

Portar a `ecomdelivery/scripts/`:

- `dev.sh` — levanta backend (`:5000`) + frontend (`:5173`) en background con PID/logs.
- `run-all-tests.sh` — batería unificada (backend lint+test, frontend lint+build) y modo `docker`.
- `backup.sh` / `restore.sh` — respaldo y restauración de DB + `.env` + imágenes, con soporte de receptor remoto.
- `deploy.sh` — `git pull` + `docker compose up -d --build`.
- `synthetic-check.js` — health checks de producción.
- `server.js` — receptor de backups (servicio de infraestructura).
- `package.json` raíz con atajos npm.

## 3. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Alcance | Tier 1 (dev/tests/backup/restore/deploy) + Tier 2 (`synthetic-check`) |
| D2 | Atajos | `package.json` raíz con scripts `dev/test/monitor/backup/restore/deploy` |
| D3 | Backup remoto | Se conserva `BACKUP_RECEIVER_URL` y se porta `server.js` |
| D4 | No se porta | `create-tenant.js`, `migrate-tenant.sh`, `provision-single.sh`, `single-store.sh` (multi-tenant/single-store) |
| D5 | e2e | No se porta la suite Playwright |

## 4. Adaptaciones específicas

- `PROJECT=ecomdelivery`, `DB_NAME=ecomdelivery`, `IMAGES_DIR=frontend/public/images`.
- `run-all-tests.sh`: sin modos `e2e`/`--tenant`/`--admin`; modo `docker` = `docker compose config -q`.
- `synthetic-check.js`: endpoints `/health`, `/api/config`, `/api/businesses`, `/api/businesses/featured`.
- `server.js`: `PORT`/`DEST` configurables por env (defaults 3200 / `/mnt/vps-backups`).
- `AGENTS.md`: la regla de pruebas apunta a `scripts/run-all-tests.sh`.

## 5. Criterios de aceptación

- [x] `bash -n` pasa en todos los `.sh` y `node --check` en los `.js`.
- [x] `./scripts/run-all-tests.sh help` y `./scripts/dev.sh status` funcionan.
- [x] `package.json` raíz con los atajos.
- [x] `docs/commands.md` documenta la sección Scripts.
- [x] `docs/file-inventory.md` incluye `scripts/` y `package.json`.
- [x] `AGENTS.md` referencia `scripts/run-all-tests.sh`.
- [x] `backups/` y `tmp/` continúan ignorados en git.

# Deploy — Smoke check dentro del contenedor backend

> **Estado:** Implementado — commit `6c90243`

## Contexto

`scripts/deploy.sh` terminaba con `BASE_URL=... node scripts/synthetic-check.js` ejecutado en el **host**. En el servidor de despliegue ese comando falló con `node: command not found`, aunque los contenedores ya estaban sanos:

```
✔ Container ecd-backend     Healthy   12.9s
✔ Container aytencargo-db-1 Healthy   12.9s
✔ Container ecd-frontend    Healthy   27.9s
scripts/deploy.sh: line 42: node: command not found
```

Por `set -euo pipefail`, el deploy abortaba con código 1 justo antes de imprimir "Deploy completo y verificado", produciendo una **falsa alarma**: la app sí quedaba desplegada, pero la verificación no corría y el script reportaba fallo (relevante para SSH no interactivo, `sudo` con `secure_path`, cron o usuarios sin Node en el `PATH`).

## Decisión

Ejecutar el smoke check **dentro del contenedor `backend`**, que ya incluye Node 20, en lugar de depender de un Node instalado en el host.

Alternativas descartadas:

- Instalar/asegurar Node en el `PATH` del usuario que despliega: frágil y repetible en cada entorno.
- Fallback a `curl`/`wget`: válido, pero reescribe el check y duplica lógica ya existente en `synthetic-check.js`.
- Omitir el check si falta Node: convierte la verificación en opcional y pierde la garantía del deploy.

## Cambios

- `docker-compose.yml` (servicio `backend`): bind mount read-only `./scripts:/opt/smoke:ro`. Se usa `/opt/smoke` para **no pisar** el `/app/scripts` propio del backend.
- `scripts/deploy.sh`: el smoke check pasa a
  ```bash
  HEALTH_URL="${DEPLOY_HEALTH_URL:-http://frontend}"
  docker compose exec -T -e BASE_URL="$HEALTH_URL" backend \
    node /opt/smoke/synthetic-check.js
  ```
  - `-T` evita requerir TTY.
  - El default `http://frontend` resuelve al nginx interno por la red `default`, así se sigue validando el proxy y no solo el backend.
  - `DEPLOY_HEALTH_URL` puede apuntar al dominio público si se desea.
- `docs/commands.md`: descripción del deploy y del script de monitoreo actualizadas.

## Criterios de aceptación

- [x] `docker compose config` válido con el nuevo mount.
- [x] `bash -n scripts/deploy.sh` sin errores.
- [x] El deploy completa e imprime "Deploy completo y verificado" sin Node en el host.
- [x] Los 4 checks sintéticos pasan (`/health`, `/api/config`, `/api/businesses`, `/api/businesses/featured`).

## Notas

- El check valida el camino nginx → backend por nombre de servicio; no valida el puerto publicado en el host. Para probar la URL pública, usar `DEPLOY_HEALTH_URL=https://aytencargo.com`.
- `scripts/synthetic-check.js` sigue disponible para cron/`npm run monitor` fuera del deploy.

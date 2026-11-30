# Plan: despliegue de radar junto a delivery

## 1. Contexto

`radar` es un repositorio independiente clonado de `ecomdelivery` en la rama
`feat/social-network` (red social, sin repartidores ni comisión). La app de
delivery sigue en el repo `ecomdelivery` (rama `main`) y conserva
`aytencargo.com` + `delivery.aytencargo.com`.

Radar vive en **`radar.aytencargo.com`** y convive con delivery en el mismo VPS
y la misma red `proxy-net`.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Dominio | `radar.aytencargo.com` |
| D2 | Apex y delivery | Pertenecen al proyecto de delivery; radar no los sirve ni redirige |
| D3 | Contenedores | `radar-backend` / `radar-frontend`; proyecto compose `radar` |
| D4 | DB y volúmenes | DB `radar`; volúmenes `radar_pgdata` / `radar_uploads` |
| D5 | Proxy | Bloque APP propio en `infra-proxy` (ver §3) |
| D6 | Sesiones | Origen nuevo: los usuarios inician sesión de nuevo |

## 3. Bloque del proxy (`infra-proxy/.env`)

Añadir una app al final e incrementar `APPS`:

```env
APP_N_DOMAIN=radar.aytencargo.com
APP_N_BACKEND_HOST=radar-backend
APP_N_BACKEND_PORT=5000
APP_N_FRONTEND_HOST=radar-frontend
APP_N_FRONTEND_PORT=80
APP_N_WILDCARD=0
APP_N_API_STRIP=0
APP_N_PERMISSIONS_POLICY="camera=(self), geolocation=(self), microphone=()"
```

Notas:

- `WILDCARD=0` evita un certificado `*.radar...`; el bloque de delivery mantiene
  el wildcard `*.aytencargo.com`, que ya cubre `radar.aytencargo.com`.
- Con `BACKEND_HOST`, Caddy manda `/api/*`, `/privacy*` y `/terms*` directo a
  `radar-backend`. El resto va a `radar-frontend`.
- Caddy prioriza el host específico sobre el wildcard (verificado con
  `caddy adapt`: `radar.aytencargo.com` se evalúa antes que `*.aytencargo.com`).
- Recrear Caddy para regenerar el Caddyfile:

  ```bash
  cd /ruta/a/infra-proxy
  docker compose up -d --force-recreate caddy
  ```

## 4. Runbook en el VPS

```bash
# 1) DNS: radar debe resolver (proxied en Cloudflare)
dig +short radar.aytencargo.com

# 2) Repo y .env
cd /ruta/a/radar
cp .env.example .env
# Editar:
#   DB_PASSWORD / JWT_SECRET / SUPER_ADMIN_SECURITY_KEY (distintos a delivery)
#   HTTP_PORT=8081          (8080 puede estar ocupado por delivery)
#   HTTP_BIND=127.0.0.1
#   APP_URL=https://radar.aytencargo.com
#   SMTP / Twilio / Maps según aplique

# 3) Levantar (las migraciones corren al arrancar el backend)
docker compose up -d --build --wait
docker compose exec backend node scripts/make-super-admin.js <telefono>

# 4) Recrear Caddy con el bloque nuevo
cd /ruta/a/infra-proxy
docker compose up -d --force-recreate caddy
```

## 5. Verificación

```bash
curl -sS -o /dev/null -w '%{http_code}\n' https://radar.aytencargo.com/
curl -sS https://radar.aytencargo.com/healthz
curl -sS https://radar.aytencargo.com/api/businesses | head -c 200
curl -sS https://radar.aytencargo.com/robots.txt | tail -2
curl -sS https://radar.aytencargo.com/sitemap.xml | head -5

# Delivery sigue intacto
curl -sS -o /dev/null -w '%{http_code}\n' https://aytencargo.com/

# TLS
echo | openssl s_client -servername radar.aytencargo.com -connect radar.aytencargo.com:443 2>/dev/null \
  | openssl x509 -noout -subject -issuer -ext subjectAltName

docker logs --since 10m infra-proxy-caddy 2>&1 | grep -Ei 'error|certificate|obtain'
```

En navegador: login, ubicación/mapa y QR de tienda (debe generar
`radar.aytencargo.com/...`).

## 6. Criterios de aceptación

- [ ] `https://radar.aytencargo.com/` sirve la SPA (200) y `/healthz` responde `ok`.
- [ ] `/api/*` funciona en radar (login y `GET /api/businesses`).
- [ ] `robots.txt` y `sitemap.xml` apuntan a radar.
- [ ] `https://aytencargo.com/` sigue sirviendo la app de delivery sin cambios.
- [ ] Contenedores `radar-backend`/`radar-frontend`; DB `radar`; volúmenes `radar_*`.
- [ ] Caddy no registra errores de certificado ni de sitios ambiguos.
- [ ] Maps y geolocalización funcionan con la key restringida a radar.
- [ ] `npm run lint` y las pruebas pasan.

## 7. Riesgos y notas

- **Puerto del host:** el frontend publica `HTTP_PORT` (default 80). Con Caddy
  ocupando 80/443, define `HTTP_PORT=8081` y `HTTP_BIND=127.0.0.1`.
- **Migraciones:** el backend ejecuta `db/setup.js` al arrancar; la primera
  subida crea el esquema en la DB `radar`.
- **Emails/Brevo:** el `From` puede seguir siendo `soporte@aytencargo.com`; la
  autenticación SPF/DKIM es del dominio, no del subdominio. Solo los enlaces usan
  `APP_URL`.
- **PWA:** `radar.aytencargo.com` es un origen nuevo; hay que reinstalar la app.
- **Landing corporativa:** si el apex deja de ser delivery, es un cambio del otro
  proyecto, no de radar.

## 8. Origen del cambio

Este repo conserva la historia de `feat/social-network` (11 commits sobre
`main`) y el commit `84e15d5`, que dejó las URLs de marca derivadas del host.
En la separación se eliminaron de `radar.conf` los redirects del apex y de
delivery, que pertenecen al repo de delivery.

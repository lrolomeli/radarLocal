# Plan: mover la app de `aytencargo.com` a `radar.aytencargo.com`

## 1. Contexto

Hoy la app (home + landing unificados) vive en `aytencargo.com` y
`delivery.aytencargo.com` responde 301 al apex (`deploy/nginx/ecomdelivery.conf`).
Se quiere que la app viva en **`radar.aytencargo.com`**; `aytencargo.com` quedará
como sitio corporativo propio en el futuro y, mientras no exista, redirige a la
app.

Restricción acordada: **no modificar `infra-proxy`** en esta migración. Es viable
porque el bloque de la app publica el wildcard `*.aytencargo.com`
(`proxy/entrypoint.sh`), que ya cubre `radar.aytencargo.com` y su certificado.

## 2. Decisiones

| # | Punto | Elección |
|---|---|---|
| D1 | Dominio de la app | `radar.aytencargo.com` |
| D2 | Apex `aytencargo.com` | Transitoriamente redirige a radar; a futuro, landing corporativa propia (otro proyecto, otro bloque en `infra-proxy`) |
| D3 | `delivery.aytencargo.com` | Alias legado: redirige a radar |
| D4 | Código de redirect | 302 al desplegar; 301 tras 24–48 h de verificación (evita bucles cacheados en un rollback) |
| D5 | `infra-proxy` | Sin cambios |
| D6 | Ejecución | El agente prepara código y commit; el usuario ejecuta el runbook en el VPS |
| D7 | URLs públicas (tienda/QR) | Se derivan de `window.location.origin`, no se hardcodea el dominio |

## 3. Alcance

**Dentro:** nginx de ecomdelivery, `APP_URL`, URLs hardcodeadas de marca/SEO,
runbook del VPS, integraciones externas (Twilio, Google Maps, Cloudflare),
documentación.

**Fuera:** construir el sitio corporativo del apex; cambios en `infra-proxy`;
renombrar la marca en la UI; rediseño del home.

## 4. Preflight (solo lectura, en el VPS)

```bash
INFRA=/ruta/a/infra-proxy
ECD=/ruta/a/ecomdelivery

# 1) Caddyfile generado (autoritativo)
docker exec infra-proxy-caddy cat /etc/caddy/Caddyfile.d/routes.caddy

# 2) Variables de apps del proxy
grep -E '^APP_[0-9]+_' "$INFRA/.env"

# 3) Config efectiva de la app
cd "$ECD"
grep -E '^(APP_URL|HTTP_PORT|HTTP_BIND)=' .env
docker compose config | grep -E 'APP_URL|HTTP_(PORT|BIND)'

# 4) DNS de radar
dig +short radar.aytencargo.com
```

Comprobaciones que pueden invalidar el enfoque:

| Hallazgo | Acción |
|---|---|
| `APP_1_WILDCARD=0` (no aparece `*.aytencargo.com`) | Caddy no sirve radar: habría que añadir un bloque APP en `infra-proxy` (rompe D5). |
| `dig` de radar vacío | Crear el registro DNS en Cloudflare (proxied), igual que apex/delivery. |
| Redirect Rule en Cloudflare `radar/delivery → apex` | Eliminarla; si no, el origen nunca se alcanza. |
| `APP_1_API_STRIP` sin `=0` | Confirmar; ecomdelivery monta sus rutas bajo `/api`. |
| `APP_1_PERMISSIONS_POLICY` sin `geolocation=(self)` | No se toca aquí, pero la ubicación ya estaría bloqueada. |

## 5. Cambios en el repo `ecomdelivery`

| Archivo | Cambio |
|---|---|
| `deploy/nginx/ecomdelivery.conf` | App en `radar.aytencargo.com`; apex + `www` → radar (302 inicial); `delivery` → radar (302 inicial); región `default_server` sin cambios (healthchecks y smoke check). |
| `deploy/nginx/locations.conf` | Actualizar comentario de cabecera (un solo sitio). |
| `docker-compose.yml` | Fallback `APP_URL: ${APP_URL:-https://radar.aytencargo.com}`. |
| `.env.example` | `APP_URL` y comentarios de marca → radar; nota de `APP_N_PERMISSIONS_POLICY` con geolocation. |
| `backend/src/boot/worker.js` | Fallbacks de `APP_URL` (robots y sitemap) → radar. |
| `frontend/index.html` | `og:url`, `og:image`, `twitter:image` → `https://radar.aytencargo.com`. |
| `frontend/public/robots.txt` | `Sitemap:` → radar. |
| `frontend/src/pages/admin/StorePage.jsx` | `storeUrl` con `window.location.origin`; placeholder con `window.location.host`. |
| `frontend/src/shared/BusinessCreateForm.jsx` | Placeholder con `window.location.host`. |
| `frontend/src/content/legal/terms.js` | Mencionar `radar.aytencargo.com` como dominio de la plataforma. |
| `scripts/synthetic-check.js` | Actualizar el comentario de ejemplo a radar. |

### Bloque nginx propuesto

```nginx
# ─── App: radar.aytencargo.com ───────────────────────────────────────────────
server {
  listen 80;
  listen [::]:80;
  server_name radar.aytencargo.com;
  include /etc/nginx/snippets/ecd-locations.conf;
}

# ─── Apex: transitorio hasta la landing corporativa ──────────────────────────
server {
  listen 80;
  listen [::]:80;
  server_name aytencargo.com www.aytencargo.com;

  location = /healthz { return 200 "ok"; }
  location / { return 302 https://radar.aytencargo.com$request_uri; }  # 301 tras verificar
}

# ─── Alias legado ────────────────────────────────────────────────────────────
server {
  listen 80;
  listen [::]:80;
  server_name delivery.aytencargo.com;

  location = /healthz { return 200 "ok"; }
  location / { return 302 https://radar.aytencargo.com$request_uri; }  # 301 tras verificar
}

# Fallback (healthchecks por IP / red interna) — SIN CAMBIOS
server {
  listen 80 default_server;
  listen [::]:80 default_server;
  server_name _;
  include /etc/nginx/snippets/ecd-locations.conf;
}
```

> El `default_server` debe seguir sirviendo la app: `scripts/deploy.sh` ejecuta el
> smoke check contra `http://frontend` (`/health`, `/api/config`,
> `/api/businesses`). No convertirlo en redirect.

## 6. Runbook en el VPS

### 6.1 Ventana de cambio

```bash
cd "$ECD"
cp .env ".env.bak-$(date +%F)"

# Editar .env:
#   APP_URL=https://radar.aytencargo.com

# Desplegar código (nginx) y APP_URL juntos
./scripts/deploy.sh            # o: git pull && docker compose up -d --build --wait
```

`APP_URL` y el nginx entran en el mismo despliegue: si cambia solo el nginx,
Twilio firma con el dominio viejo y sus webhooks darán 403.

### 6.2 Integraciones externas (mismo día)

1. **Cloudflare DNS**: registro de `radar.aytencargo.com` (proxied), si no existía.
2. **Twilio Console** → Verify Service → status callback:
   `https://radar.aytencargo.com/api/phone/twilio-events`.
3. **Google Cloud** → HTTP referrers de `VITE_GOOGLE_MAPS_API_KEY`: añadir
   `https://radar.aytencargo.com/*` (mantener apex durante la transición).
4. **Search Console**: propiedad `radar.aytencargo.com` + sitemap nuevo.

### 6.3 Verificación

```bash
# Apex, www y alias legado → radar conservando ruta y query
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' 'https://aytencargo.com/login?x=1'
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' 'https://www.aytencargo.com/'
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' 'https://delivery.aytencargo.com/pedido/9'

# App viva en radar
curl -sS -o /dev/null -w '%{http_code}\n' https://radar.aytencargo.com/
curl -sS https://radar.aytencargo.com/healthz
curl -sS https://radar.aytencargo.com/robots.txt | tail -2
curl -sS https://radar.aytencargo.com/sitemap.xml | head -5
curl -sS https://radar.aytencargo.com/api/businesses | head -c 200

# TLS cubierto por el wildcard existente
echo | openssl s_client -servername radar.aytencargo.com -connect radar.aytencargo.com:443 2>/dev/null \
  | openssl x509 -noout -subject -issuer -ext subjectAltName

# Caddy sin errores de cert
docker logs --since 10m infra-proxy-caddy 2>&1 | grep -Ei 'error|certificate|obtain'
```

En navegador: login, geolocalización, mapa, QR de tienda (debe generar
`radar.aytencargo.com/...`), sitemap con URLs nuevas.

### 6.4 Cierre del redirect

A las 24–48 h sin incidencias, cambiar los tres `return 302` por `return 301`
(commit mínimo) y desplegar. Recién entonces dar por cerrado el plan.

### 6.5 Rollback

```bash
cd "$ECD"
cp .env.bak-AAAA-MM-DD .env      # APP_URL vuelve a https://aytencargo.com
git revert <commit>              # nginx vuelve a delivery→apex y apex sirviendo la app
docker compose up -d --build --wait
```

Con 302 en la primera ventana, el rollback no deja bucles en navegadores.

## 7. Criterios de aceptación

- [ ] `https://radar.aytencargo.com/` sirve la SPA (200) y `/healthz` responde `ok`.
- [ ] `https://aytencargo.com/<ruta>?<query>` responde 302/301 a
      `https://radar.aytencargo.com/<ruta>?<query>`.
- [ ] `https://delivery.aytencargo.com/...` responde 302/301 a radar.
- [ ] `/api/*` funciona en radar (login y `GET /api/businesses`).
- [ ] `robots.txt` y `sitemap.xml` en radar apuntan a radar.
- [ ] QR/enlace de tienda generado desde admin usa `radar.aytencargo.com`.
- [ ] Twilio Verify entrega su callback a radar sin 403.
- [ ] Maps y geolocalización funcionan con la key restringida a radar.
- [ ] Caddy no registra errores de certificado.
- [ ] `npm run lint` y las pruebas unitarias pasan (previo permiso del usuario).
- [ ] Documentación listada abajo actualizada.

## 8. Riesgos y notas

- **`/api`, `/privacy`, `/terms` en el apex no se redirigen** si el proxy define
  `BACKEND_HOST` (Caddy las manda directo al backend, sin pasar por nginx). Es
  inofensivo; se corrige cuando el apex tenga su propio bloque.
- **`www.aytencargo.com` hace dos saltos** (`www→apex` en Caddy y `apex→radar` en
  nginx). Cosmético.
- **Sesión y PWA**: al cambiar de origen, todos vuelven a iniciar sesión y las PWA
  instaladas deben reinstalarse desde radar. Los QR impresos siguen funcionando.
- **SEO**: los enlaces viejos se consolidan con el 301 final; el canonical se
  recalcula en runtime (`usePageMeta`), pero `og:*` y `robots.txt` son estáticos.
- **Emails/Brevo**: el `From` sigue siendo `soporte@aytencargo.com`; SPF/DKIM no
  cambian. Solo los enlaces pasan a radar vía `APP_URL`.
- **Subdominios arbitrarios** siguen cayendo en el `default_server` (sirven la
  app). Se mantiene por el smoke check; endurecerlo es otro trabajo.
- **Landing corporativa**: cuando exista, el apex debe salir del nginx de la app y
  entrar como bloque nuevo en `infra-proxy`; en ese momento sí se toca el proxy.

## 9. Documentación a actualizar

- `README.md` (descripción, sección nginx, proxy).
- `docs/commands.md` (nota de nginx).
- `docs/rules/design-rules.md` (dominio y redirect).
- `docs/rules/backend-rules.md` (`APP_URL` de producción).
- `docs/guides/quick-start.md` (referrers de Maps).
- `docs/plans/pending/home-landing-unificado.md` (D1/D10 superados: el home
  unificado sigue dentro de la app, ahora en radar).

## 10. Orden de implementación

1. Preflight del §4 y confirmar DNS de radar.
2. Cambios de código del §5 + `npm run lint` y pruebas (con permiso).
3. Commit + push (con `[skip ci]` salvo indicación contraria).
4. Runbook §6 en el VPS.
5. Verificación §6.3 y, a las 24–48 h, §6.4 (302 → 301).
6. Mover el plan a `docs/plans/done/` con los SHA.

# ecomdelivery — Plataforma de delivery multi-negocio

Backend API for Ay! Te Encargo Delivery.

## Quick start

```bash
cp .env.example .env    # edit with your values
npm install
npm run dev             # starts with --watch
```

## Docker

```bash
docker-compose up -d
```

## Super admin

The first super admin is bootstrapped by promoting a registered user:

```bash
cd backend
npm run make:superadmin -- 3312345678     # phone, email or uid
npm run make:superadmin -- user@mail.com --revoke  # to remove the flag
```

Then visit `/super` in the app (Negocios, Unidades, Catálogo global).

## Stack

- Node.js + Express (ES modules, cluster mode)
- PostgreSQL 16 (single DB, all tables in `public`)
- Redis (optional, silent fallback)
- JWT auth (phone + password)
- Twilio Verify (phone OTP)
- Nodemailer (email)
- Google Maps (geocoding, maps)

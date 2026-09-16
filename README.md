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

## Stack

- Node.js + Express (ES modules, cluster mode)
- PostgreSQL 16 (single DB, all tables in `public`)
- Redis (optional, silent fallback)
- JWT auth (phone + password)
- Twilio Verify (phone OTP)
- Nodemailer (email)
- Google Maps (geocoding, maps)

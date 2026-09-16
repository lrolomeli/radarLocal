# ─── Build de la SPA ─────────────────────────────────────────────────────────
FROM node:20-alpine AS build
WORKDIR /app

COPY frontend/package*.json ./
RUN npm ci

COPY frontend/ ./

ARG VITE_API_BASE_URL=/api
ARG VITE_APP_NAME="Ay! Te Encargo Delivery"
ARG VITE_BRAND_NAME="Ay! Te Encargo"
ARG VITE_BRAND_HOSTS="aytencargo.com,www.aytencargo.com"
ARG VITE_DELIVERY_URL="https://delivery.aytencargo.com"
ARG VITE_GOOGLE_MAPS_API_KEY=""
ARG VITE_SUPPORT_WHATSAPP=""

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL \
    VITE_APP_NAME=$VITE_APP_NAME \
    VITE_BRAND_NAME=$VITE_BRAND_NAME \
    VITE_BRAND_HOSTS=$VITE_BRAND_HOSTS \
    VITE_DELIVERY_URL=$VITE_DELIVERY_URL \
    VITE_GOOGLE_MAPS_API_KEY=$VITE_GOOGLE_MAPS_API_KEY \
    VITE_SUPPORT_WHATSAPP=$VITE_SUPPORT_WHATSAPP

RUN npm run build

# ─── Nginx: 2 dominios + proxy a la API ──────────────────────────────────────
FROM nginx:1.27-alpine AS serve

RUN mkdir -p /etc/nginx/snippets /var/www/uploads

COPY deploy/nginx/locations.conf /etc/nginx/snippets/ecd-locations.conf
COPY deploy/nginx/ecomdelivery.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

HEALTHCHECK --interval=15s --timeout=3s --retries=5 \
  CMD wget -q -O - http://localhost/healthz || exit 1

EXPOSE 80

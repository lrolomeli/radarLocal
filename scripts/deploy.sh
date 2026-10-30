#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# ============================================================
# Deploy — backup + pull + rebuild + health check
#
# Variables:
#   RUN_BACKUP=0         Omite el backup previo
#   DEPLOY_HEALTH_URL    URL para el smoke check (default: puerto publicado)
# ============================================================

if [ "${RUN_BACKUP:-1}" = "1" ]; then
  echo "========================================"
  echo "💾 Backup previo al deploy..."
  echo "========================================"
  bash scripts/backup.sh
fi

echo ""
echo "========================================"
echo "🔄 Pulling latest code..."
echo "========================================"
git pull --ff-only

echo ""
echo "========================================"
echo "🐳 Rebuilding containers..."
echo "========================================"
docker compose up -d --build --wait

echo ""
echo "========================================"
echo "🔍 Smoke check..."
echo "========================================"
HEALTH_URL="${DEPLOY_HEALTH_URL:-http://frontend}"
docker compose exec -T -e BASE_URL="$HEALTH_URL" backend \
  node /opt/smoke/synthetic-check.js

echo ""
echo "========================================"
echo "✅  Deploy completo y verificado"
echo "========================================"

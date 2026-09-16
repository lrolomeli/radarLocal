#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# ============================================================
# Deploy — pull + rebuild (sin backup)
# Ejecuta backup aparte si lo necesitas: bash scripts/backup.sh
# ============================================================

echo "========================================"
echo "🔄 Pulling latest code..."
echo "========================================"
git pull

echo ""
echo "========================================"
echo "🐳 Rebuilding containers..."
echo "========================================"
docker compose up -d --build

echo ""
echo "========================================"
echo "✅  Deploy completo"
echo "========================================"

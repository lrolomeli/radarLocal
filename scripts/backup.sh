#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# ============================================================
# Backup — DB + .env + images
# ============================================================

PROJECT="${BACKUP_PROJECT:-ecomdelivery}"
BACKUP_DIR="$(dirname "$0")/../backups"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
DEST="${BACKUP_DIR}/${PROJECT}-backup-${TIMESTAMP}"
COMPOSE_FILE="${BACKUP_COMPOSE_FILE:-$(dirname "$0")/../docker-compose.yml}"
ENV_FILE="${BACKUP_ENV_FILE:-$(dirname "$0")/../.env}"
IMAGES_DIR="${BACKUP_IMAGES_DIR:-$(dirname "$0")/../frontend/public/images}"

COMPOSE_FLAGS=(-f "$COMPOSE_FILE" --env-file "$ENV_FILE")
if [ -n "${BACKUP_PROJECT_NAME:-}" ]; then
  COMPOSE_FLAGS+=(-p "$BACKUP_PROJECT_NAME")
fi

# Load .env so variables like BACKUP_RECEIVER_URL are available
if [ -f "$ENV_FILE" ]; then
  while IFS= read -r line; do
    case "$line" in
      ''|\#*) continue ;;
      *)
        key="${line%%=*}"
        val="${line#*=}"
        export "$key=$val"
        ;;
    esac
  done < "$ENV_FILE"
fi

mkdir -p "$DEST"

echo "========================================"
echo "Backup — $TIMESTAMP"
echo "Destino: $DEST"
echo "========================================"

# ---- 1. Database dump via Docker ----
if docker compose "${COMPOSE_FLAGS[@]}" ps db &>/dev/null; then
  echo "[1/3] Dumping PostgreSQL database..."
  docker compose "${COMPOSE_FLAGS[@]}" exec -T db \
    pg_dump -U "${DB_USER:-postgres}" "${DB_NAME:-ecomdelivery}" \
    --clean --if-exists --no-owner \
    > "$DEST/database.sql"
  gzip "$DEST/database.sql"
  echo "      OK -> database.sql.gz ($(du -h "$DEST/database.sql.gz" | cut -f1))"
else
  echo "[1/3] WARN: Container db not running — skipping DB dump"
fi

# ---- 2. .env ----
if [ -f "$ENV_FILE" ]; then
  echo "[2/3] Copying .env..."
  cp "$ENV_FILE" "$DEST/.env"
  echo "      OK"
else
  echo "[2/3] WARN: .env not found — skipping"
fi

# ---- 3. Images ----
if [ -d "$IMAGES_DIR" ]; then
  echo "[3/3] Packing images..."
  tar -czf "$DEST/images.tar.gz" -C "$(dirname "$IMAGES_DIR")" "images"
  echo "      OK -> images.tar.gz ($(du -h "$DEST/images.tar.gz" | cut -f1))"
else
  echo "[3/3] WARN: $IMAGES_DIR not found — skipping"
fi

echo ""
echo "========================================"
echo "Backup completo: $DEST"
echo "========================================"

# ---- Cleanup: keep last 10, remove older ----
echo ""
echo "Limpiando backups antiguos (guardando los últimos 10)..."
ls -dt "${BACKUP_DIR}/${PROJECT}-backup-"* 2>/dev/null \
  | tail -n +11 \
  | while read -r old; do
      echo "  Eliminando: $old"
      rm -rf "$old"
    done
echo "OK"
echo ""

# ---- 4. Send to backup receiver ----
if [ -n "${BACKUP_RECEIVER_URL:-}" ]; then
  echo "[4/4] Sending backup to receiver..."
  TARBALL="$BACKUP_DIR/backup.tar.gz"
  tar -czf "$TARBALL" -C "$DEST" .

  SIZE=$(stat -c%s "$TARBALL" 2>/dev/null || stat -f%z "$TARBALL" 2>/dev/null)
  MAX_SIZE=104857600  # 100 MB — Cloudflare free/pro limit

  if [ -n "$SIZE" ] && [ "$SIZE" -gt "$MAX_SIZE" ]; then
    echo "      SKIPPED (${SIZE} bytes exceeds 100 MB Cloudflare limit)"
    rm -f "$TARBALL"
  else
    SHA256=$(sha256sum "$TARBALL" | cut -d' ' -f1)

    if curl -s -S --fail -X POST \
      -H "Content-Type: application/gzip" \
      -H "x-checksum: $SHA256" \
      --data-binary "@$TARBALL" \
      "$BACKUP_RECEIVER_URL/ecd-${TIMESTAMP}.tar.gz"; then
      echo "      OK (sha256: $SHA256)"
      rm -f "$TARBALL"
    else
      echo "      FAILED (sha256: $SHA256)"
    fi
  fi
fi

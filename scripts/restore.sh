#!/usr/bin/env bash
set -Eeuo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
PROJECT_ROOT="$SCRIPT_DIR/.."
cd "$PROJECT_ROOT"

# ============================================================
# Restore — DB + .env + images desde backups/
# DROPEA y recrea la base de datos ($DB_NAME) antes de restaurar:
#   DROP DATABASE IF EXISTS ... WITH (FORCE);
#   CREATE DATABASE ...;
# Esto elimina cualquier objeto huérfano y arranca desde cero.
# Uso: ./scripts/restore.sh [NUMERO] [--dry-run]
#   Sin argumento lista los backups y pregunta cuál restaurar.
# ============================================================

PROJECT="${BACKUP_PROJECT:-ecomdelivery}"
BACKUP_DIR="${BACKUP_BASE:-$PROJECT_ROOT/backups}"
COMPOSE_FILE="${BACKUP_COMPOSE_FILE:-$PROJECT_ROOT/docker-compose.yml}"
ENV_FILE="${BACKUP_ENV_FILE:-$PROJECT_ROOT/.env}"
IMAGES_DIR="${BACKUP_IMAGES_DIR:-$PROJECT_ROOT/frontend/public/images}"
DB_USER="${DB_USER:-postgres}"
DB_NAME="${DB_NAME:-ecomdelivery}"

DRY_RUN=false
ARGS=()
for a in "$@"; do
  case "$a" in
    --dry-run) DRY_RUN=true ;;
    -h|--help)
      sed -n '8,16p' "$0"
      exit 0
      ;;
    *) ARGS+=("$a") ;;
  esac
done
set -- "${ARGS[@]}"

COMPOSE_FLAGS=(-f "$COMPOSE_FILE" --env-file "$ENV_FILE")
if [ -n "${BACKUP_PROJECT_NAME:-}" ]; then
  COMPOSE_FLAGS+=(-p "$BACKUP_PROJECT_NAME")
fi

# Load .env so variables like DB_USER/DB_NAME are available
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

log_info() { echo "[INFO] $*"; }
log_error() { echo "[ERROR] $*" >&2; }

confirm_yes() {
  local prompt="$1"
  local ans
  printf "%s (s/n): " "$prompt"
  read -r ans || return 1
  case "$ans" in
    s|S|y|Y) return 0 ;;
    *) return 1 ;;
  esac
}

run_cmd() {
  if [[ "$DRY_RUN" == true ]]; then
    echo "      [DRY RUN] $*"
    return 0
  fi
  "$@"
}

if [[ ! -d "$BACKUP_DIR" ]]; then
  log_error "No existe $BACKUP_DIR"
  exit 1
fi

mapfile -t BACKUPS < <(ls -d "$BACKUP_DIR"/"${PROJECT}"-backup-* 2>/dev/null | sort -r || true)

if [[ ${#BACKUPS[@]} -eq 0 ]]; then
  log_error "No hay backups en $BACKUP_DIR (patrón ${PROJECT}-backup-*)"
  exit 1
fi

echo "========================================"
echo "Restore — lista de backups en $BACKUP_DIR"
echo "========================================"
for i in "${!BACKUPS[@]}"; do
  b="${BACKUPS[$i]}"
  idx=$((i + 1))
  fmt=""
  if [[ -f "$b/database.sql.gz" || -f "$b/database.sql" ]]; then fmt+="DB✓ "; else fmt+="DB✗ "; fi
  if [[ -f "$b/.env" ]]; then fmt+=".env✓ "; else fmt+=".env✗ "; fi
  if [[ -f "$b/images.tar.gz" ]]; then fmt+="images✓"; else fmt+="images✗"; fi
  printf "  %2d)  %s  [%s]\n" "$idx" "$(basename "$b")" "$fmt"
done
echo ""

# ---- Selección ----
if [[ $# -ge 1 ]]; then
  SEL="$1"
else
  printf "Selecciona el número de backup a restaurar: "
  if ! read -r SEL; then
    log_error "Selección vacía — abortando"
    exit 1
  fi
fi

if [[ ! "$SEL" =~ ^[0-9]+$ ]]; then
  log_error "La selección '$SEL' no es un número válido"
  exit 1
fi

NUM_BACKUPS=${#BACKUPS[@]}
if (( SEL < 1 || SEL > NUM_BACKUPS )); then
  log_error "La selección está fuera de rango (1-${NUM_BACKUPS})"
  exit 1
fi

BACKUP="${BACKUPS[$((SEL - 1))]}"

# ---- Detecta componentes del backup ----
DB_DUMP=""
if [[ -f "$BACKUP/database.sql.gz" ]]; then
  DB_DUMP="$BACKUP/database.sql.gz"
elif [[ -f "$BACKUP/database.sql" ]]; then
  DB_DUMP="$BACKUP/database.sql"
fi
HAS_ENV=false
[[ -f "$BACKUP/.env" ]] && HAS_ENV=true
HAS_IMAGES=false
[[ -f "$BACKUP/images.tar.gz" ]] && HAS_IMAGES=true

if [[ -z "$DB_DUMP" && "$HAS_ENV" == false && "$HAS_IMAGES" == false ]]; then
  log_error "El backup $(basename "$BACKUP") no contiene database.sql(.gz), .env ni images.tar.gz"
  exit 1
fi

echo "========================================"
echo "Backup seleccionado: $(basename "$BACKUP")"
echo "  1. Base de datos   $( [[ -n "$DB_DUMP" ]] && echo "-> DROP + CREATE '$DB_NAME', luego restore de $(basename "$DB_DUMP")" || echo "-> NO presente (saltará)" )"
echo "  2. Imágenes        $( [[ "$HAS_IMAGES" == true ]] && echo "-> images.tar.gz" || echo "-> NO presente (saltará)" )"
echo "  3. .env            $( [[ "$HAS_ENV" == true ]] && echo "-> se reemplazará (se guarda el actual como .env.pre-restore)" || echo "-> NO presente (saltará)" )"
echo "========================================"

if [[ "$DRY_RUN" == true ]]; then
  echo ""
  log_info "DRY RUN — no se ejecutará ningún cambio."
  run_cmd echo "Intentaría:"
  [[ -n "$DB_DUMP" ]] && echo "  - DROP DATABASE IF EXISTS '$DB_NAME' WITH (FORCE) + CREATE DATABASE, luego restaurar desde $DB_DUMP"
  [[ "$HAS_IMAGES" == true ]] && echo "  - Borrar $IMAGES_DIR y extraer images.tar.gz"
  [[ "$HAS_ENV" == true ]] && echo "  - Reemplazar $ENV_FILE por el del backup"
  exit 0
fi

# ---- Backup de seguridad del estado actual ----
echo ""
if confirm_yes "¿Crear backup de seguridad del estado actual (backup.sh) antes de restaurar?"; then
  log_info "Creando backup de seguridad..."
  "$SCRIPT_DIR/backup.sh"
else
  log_info "Omitiendo backup de seguridad"
fi

# ---- Confirmación final ----
echo ""
echo "ADVERTENCIA: se DROPEARÁ y recreará la base '$DB_NAME'"
echo "(DROP DATABASE IF EXISTS ... WITH (FORCE); CREATE DATABASE;)."
echo "Se pierde TODO el contenido actual (todo el esquema public)."
if ! confirm_yes "¿Dropear '$DB_NAME' y restaurar $(basename "$BACKUP") AHORA?"; then
  log_error "Restore cancelado por el usuario"
  exit 1
fi

# ---- 1. Base de datos ----
restore_db() {
  local dump="$1"

  if ! docker compose "${COMPOSE_FLAGS[@]}" ps db &>/dev/null; then
    log_error "El contenedor 'db' no está corriendo — no se puede dropear/restaurar la base."
    log_error "Levanta el stack (docker compose up -d db) y vuelve a intentar."
    exit 1
  fi

  if [[ "$DB_NAME" == "postgres" ]]; then
    log_error "DB_NAME='postgres' es la base de mantenimiento del contenedor — restore abortado por seguridad."
    exit 1
  fi

  echo "[1/3] Dropeando y recreando la base '$DB_NAME'..."
  if [[ "$DRY_RUN" == true ]]; then
    echo "      [DRY RUN] DROP DATABASE IF EXISTS \"$DB_NAME\" WITH (FORCE);"
    echo "      [DRY RUN] CREATE DATABASE \"$DB_NAME\";"
    echo "      [DRY RUN] $dump -> docker compose exec db psql -U $DB_USER $DB_NAME"
    return 0
  fi
  docker compose "${COMPOSE_FLAGS[@]}" exec -T db \
    psql -v ON_ERROR_STOP=1 -U "$DB_USER" -d postgres \
    -c "DROP DATABASE IF EXISTS \"$DB_NAME\" WITH (FORCE);" \
    -c "CREATE DATABASE \"$DB_NAME\";"
  echo "      OK"

  echo "      Restaurando datos desde $(basename "$dump")..."
  if [[ "$dump" == *.gz ]]; then
    gunzip -c "$dump" | docker compose "${COMPOSE_FLAGS[@]}" exec -T db \
      psql -v ON_ERROR_STOP=1 -U "$DB_USER" "$DB_NAME"
  else
    docker compose "${COMPOSE_FLAGS[@]}" exec -T db \
      psql -v ON_ERROR_STOP=1 -U "$DB_USER" "$DB_NAME" < "$dump"
  fi
  echo "      OK"
}

# ---- 2. Imágenes ----
restore_images() {
  local tarball="$1"
  echo "[2/3] Reemplazando imágenes..."
  run_cmd rm -rf "$IMAGES_DIR"
  run_cmd tar -xzf "$tarball" -C "$(dirname "$IMAGES_DIR")"
  echo "      OK"
}

# ---- 3. .env ----
restore_env() {
  echo "[3/3] Reemplazando .env..."
  if [[ -f "$ENV_FILE" ]]; then
    run_cmd cp "$ENV_FILE" "$ENV_FILE.pre-restore"
  fi
  run_cmd cp "$BACKUP/.env" "$ENV_FILE"
  echo "      OK"
}

STEPS=(1 2 3)
for s in "${STEPS[@]}"; do
  case "$s" in
    1) [[ -n "$DB_DUMP" ]] && restore_db "$DB_DUMP" ;;
    2) [[ "$HAS_IMAGES" == true ]] && restore_images "$BACKUP/images.tar.gz" ;;
    3) [[ "$HAS_ENV" == true ]] && restore_env ;;
  esac
done

echo ""
echo "========================================"
echo "Restore completado desde: $(basename "$BACKUP")"
echo "========================================"
echo ""
echo "Siguientes pasos:"
echo "  - Reinicia el backend para que tome el nuevo .env:"
echo "      ./scripts/dev.sh restart                          # desarrollo"
echo "      docker compose --env-file .env restart backend   # producción"
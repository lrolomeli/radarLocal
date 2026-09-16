#!/bin/bash
# =============================================================================
# ecomdelivery — Development Server Runner
#
# Usage:
#   ./scripts/dev.sh [start|start:network|stop|status|restart|logs|help]
#
# Modes:
#   start         Inicia backend + frontend en background (localhost)
#   start:network Inicia frontend en 0.0.0.0 para acceso desde otros devices
#   stop          Detiene ambos procesos
#   status        Muestra si están corriendo
#   restart       Detiene y vuelve a iniciar
#   logs          Muestra logs en tiempo real (Ctrl+C para salir)
#   help          Muestra esta ayuda
#
# Requirements:
#   - concurrently (npm install --save-dev concurrently)
#   - pg_isready (PostgreSQL client tools)
#   - PostgreSQL running on port 5432
#
# Ports:
#   Backend:  5000
#   Frontend: 5173
# =============================================================================

set -e

# --- Config ---
PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PID_DIR="$PROJECT_ROOT/tmp/pids"
LOG_DIR="$PROJECT_ROOT/tmp/logs"
BACKEND_PID_FILE="$PID_DIR/backend.pid"
FRONTEND_PID_FILE="$PID_DIR/frontend.pid"
BACKEND_LOG="$LOG_DIR/backend.log"
FRONTEND_LOG="$LOG_DIR/frontend.log"
BACKEND_PORT=5000
FRONTEND_PORT=5173
PG_PORT="${DB_PORT:-5432}"
PG_HOST="${DB_HOST:-localhost}"
WAIT_SECONDS=5

# --- Helper: ensure directories exist ---
ensure_dirs() {
  mkdir -p "$PID_DIR" "$LOG_DIR"
}

# --- Helper: get PID from file or "none" ---
get_pid() {
  local f="$1"
  if [ -f "$f" ] && kill -0 "$(cat "$f")" 2>/dev/null; then
    cat "$f"
  else
    echo "none"
  fi
}

# --- Helper: check if port is listening ---
port_listening() {
  if command -v nc &>/dev/null; then
    nc -z localhost "$1" &>/dev/null
  elif command -v lsof &>/dev/null; then
    lsof -i ":$1" -sTCP:LISTEN &>/dev/null
  else
    # Fallback: use /dev/tcp if available, otherwise skip
    (echo >/dev/tcp/localhost/"$1") 2>/dev/null
  fi
  return $?
}

# --- Helper: kill process by PID file ---
kill_pid_file() {
  local pid_file="$1"
  if [ -f "$pid_file" ]; then
    local pid="$(cat "$pid_file")"
    if [ "$pid" != "none" ] && kill -0 "$pid" 2>/dev/null; then
      echo "Stopping $(basename "$pid_file" .pid) (PID $pid)..."
      kill "$pid" 2>/dev/null || true
      sleep 1
      # Force kill if still alive
      if kill -0 "$pid" 2>/dev/null; then
        kill -9 "$pid" 2>/dev/null || true
      fi
    fi
    rm -f "$pid_file"
  fi
}

# --- Helper: kill stale process on port ---
kill_port() {
  local port="$1"
  local name="$2"
  if port_listening "$port"; then
    echo "Port $port ($name) is already in use. Attempting to free it..."
    if command -v fuser &>/dev/null; then
      fuser -k "$port/tcp" 2>/dev/null || true
    elif command -v lsof &>/dev/null; then
      local pid="$(lsof -ti ":$port" 2>/dev/null)"
      [ -n "$pid" ] && kill -9 "$pid" 2>/dev/null || true
    fi
    sleep 1
  fi
}

# --- Helper: wait for port to be ready ---
wait_for_port() {
  local port="$1"
  local name="$2"
  local max_wait=15
  local waited=0
  echo -n "Waiting for $name on port $port..."
  while ! port_listening "$port"; do
    sleep 1
    waited=$((waited + 1))
    echo -n "."
    if [ $waited -ge $max_wait ]; then
      echo ""
      echo "ERROR: $name did not start on port $port after ${max_wait}s"
      return 1
    fi
  done
  echo " ready!"
  return 0
}

# --- Check PostgreSQL ---
check_postgres() {
  echo "Checking PostgreSQL..."

  # Try pg_isready first
  if command -v pg_isready &>/dev/null; then
    if pg_isready -h "$PG_HOST" -p "$PG_PORT" -q 2>/dev/null; then
      echo "PostgreSQL is ready on $PG_HOST:$PG_PORT"
      return 0
    else
      echo "WARNING: pg_isready failed. Trying alternative checks..."
    fi
  fi

  # Alternative: try to connect with psql
  if command -v psql &>/dev/null; then
    if PGPASSWORD="${DB_PASSWORD:-}" psql -h "$PG_HOST" -p "$PG_PORT" -U "${DB_USER:-postgres}" -d postgres -c "SELECT 1" &>/dev/null; then
      echo "PostgreSQL is ready on $PG_HOST:$PG_PORT"
      return 0
    fi
  fi

  # Fallback: just check if port is open
  if port_listening "$PG_PORT"; then
    echo "PostgreSQL port $PG_PORT is open (could not verify with pg_isready/psql)"
    return 0
  fi

  echo "ERROR: PostgreSQL is NOT available on $PG_HOST:$PG_PORT"
  echo "Please ensure PostgreSQL is running before starting the servers."
  echo "Hint: docker compose exec db psql ... or systemctl start postgresql"
  return 1
}

# --- Commands ---
do_start() {
  local network_mode="${1:-false}"

  echo "Starting ecomdelivery development servers..."

  ensure_dirs

  # Stop any existing processes
  do_stop

  # Check PostgreSQL
  if ! check_postgres; then
    echo ""
    echo "ERROR: Cannot start servers without PostgreSQL."
    exit 1
  fi

  # Free ports if needed
  kill_port "$BACKEND_PORT" "Backend"
  kill_port "$FRONTEND_PORT" "Frontend"

  # Clear stale PID files
  rm -f "$BACKEND_PID_FILE" "$FRONTEND_PID_FILE"

  # Kill any stale processes on these ports
  sleep 1

  echo ""
  echo "Starting Backend (port $BACKEND_PORT)..."
  cd "$PROJECT_ROOT/backend"
  npm run dev >> "$BACKEND_LOG" 2>&1 &
  local backend_pid=$!
  echo "$backend_pid" > "$BACKEND_PID_FILE"
  echo "Backend started with PID $backend_pid"

  local frontend_host="localhost"
  if [ "$network_mode" = "true" ]; then
    frontend_host="0.0.0.0"
    echo "Starting Frontend (port $FRONTEND_PORT) on $frontend_host for network access..."
    cd "$PROJECT_ROOT/frontend"
    npm run dev -- --host 0.0.0.0 >> "$FRONTEND_LOG" 2>&1 &
  else
    echo "Starting Frontend (port $FRONTEND_PORT)..."
    cd "$PROJECT_ROOT/frontend"
    npm run dev >> "$FRONTEND_LOG" 2>&1 &
  fi
  local frontend_pid=$!
  echo "$frontend_pid" > "$FRONTEND_PID_FILE"
  echo "Frontend started with PID $frontend_pid"

  echo ""
  echo "Waiting ${WAIT_SECONDS}s for servers to initialize..."
  sleep "$WAIT_SECONDS"

  echo ""
  echo "Verifying servers..."

  # Check backend
  local backend_ok=false
  if wait_for_port "$BACKEND_PORT" "Backend"; then
    echo "  Backend:  http://localhost:$BACKEND_PORT"
    backend_ok=true
  fi

  # Check frontend
  local frontend_ok=false
  if wait_for_port "$FRONTEND_PORT" "Frontend"; then
    if [ "$network_mode" = "true" ]; then
      echo "  Frontend: http://$(hostname -I | awk '{print $1}'):$FRONTEND_PORT (network mode)"
    else
      echo "  Frontend: http://localhost:$FRONTEND_PORT"
    fi
    frontend_ok=true
  fi

  echo ""
  if [ "$backend_ok" = true ] && [ "$frontend_ok" = true ]; then
    echo "========================================"
    echo " All servers running successfully!"
    echo "========================================"
    echo ""
    echo "Logs: $LOG_DIR/*.log"
    echo "To view logs: $0 logs"
    echo "To stop:      $0 stop"
  else
    echo "WARNING: Some servers may not have started correctly."
    echo "Check logs: $BACKEND_LOG and $FRONTEND_LOG"
    if [ "$backend_ok" != true ]; then
      echo "  Backend failed to start on port $BACKEND_PORT"
    fi
    if [ "$frontend_ok" != true ]; then
      echo "  Frontend failed to start on port $FRONTEND_PORT"
    fi
    exit 1
  fi
}

do_stop() {
  echo "Stopping ecomdelivery development servers..."
  kill_pid_file "$BACKEND_PID_FILE"
  kill_pid_file "$FRONTEND_PID_FILE"

  # Extra cleanup of ports
  kill_port "$BACKEND_PORT" "Backend"
  kill_port "$FRONTEND_PORT" "Frontend"

  echo "Servers stopped."
}

do_status() {
  echo "ecomdelivery Development Server Status"
  echo ""

  # Backend
  local backend_pid="$(get_pid "$BACKEND_PID_FILE")"
  local backend_running=false
  if [ "$backend_pid" != "none" ] && port_listening "$BACKEND_PORT"; then
    backend_running=true
  fi

  if [ "$backend_running" = true ]; then
    echo "  Backend:  RUNNING (PID $backend_pid, port $BACKEND_PORT)"
  else
    echo "  Backend:  STOPPED (port $BACKEND_PORT)"
  fi

  # Frontend
  local frontend_pid="$(get_pid "$FRONTEND_PID_FILE")"
  local frontend_running=false
  if [ "$frontend_pid" != "none" ] && port_listening "$FRONTEND_PORT"; then
    frontend_running=true
  fi

  if [ "$frontend_running" = true ]; then
    echo "  Frontend: RUNNING (PID $frontend_pid, port $FRONTEND_PORT)"
  else
    echo "  Frontend: STOPPED (port $FRONTEND_PORT)"
  fi

  echo ""
  echo "PostgreSQL:"
  if pg_isready -h "$PG_HOST" -p "$PG_PORT" -q 2>/dev/null; then
    echo "  PostgreSQL: READY ($PG_HOST:$PG_PORT)"
  else
    echo "  PostgreSQL: NOT AVAILABLE ($PG_HOST:$PG_PORT)"
  fi

  echo ""
  echo "Logs:"
  [ -f "$BACKEND_LOG" ] && echo "  Backend:  $BACKEND_LOG ($(wc -l < "$BACKEND_LOG" 2>/dev/null || echo 0) lines)"
  [ -f "$FRONTEND_LOG" ] && echo "  Frontend: $FRONTEND_LOG ($(wc -l < "$FRONTEND_LOG" 2>/dev/null || echo 0) lines)"
}

do_restart() {
  echo "Restarting..."
  do_stop
  sleep 2
  do_start
}

do_logs() {
  if [ ! -f "$BACKEND_LOG" ] && [ ! -f "$FRONTEND_LOG" ]; then
    echo "No logs found. Have you started the servers?"
    exit 1
  fi

  echo "Showing logs... (Ctrl+C to exit)"
  echo "Backend:  $BACKEND_LOG"
  echo "Frontend: $FRONTEND_LOG"
  echo "---"

  if command -v multitail &>/dev/null; then
    multitail -l "tail -f $BACKEND_LOG" -l "tail -f $FRONTEND_LOG"
  elif command -v tail &>/dev/null; then
    tail -f "$BACKEND_LOG" "$FRONTEND_LOG" 2>/dev/null || tail -f "$BACKEND_LOG"
  else
    echo "tail not found. Logs at:"
    echo "  Backend:  $BACKEND_LOG"
    echo "  Frontend: $FRONTEND_LOG"
  fi
}

show_help() {
  echo "ecomdelivery Development Server Runner"
  echo ""
  echo "Usage:"
  echo "  $0 [start|start:network|stop|status|restart|logs|help]"
  echo ""
  echo "Modes:"
  echo "  start         Inicia backend + frontend en background (localhost)"
  echo "  start:network Inicia frontend en 0.0.0.0 para acceso desde otros devices"
  echo "  stop          Detiene ambos procesos"
  echo "  status        Muestra si están corriendo"
  echo "  restart       Detiene y vuelve a iniciar"
  echo "  logs          Muestra logs en tiempo real (Ctrl+C para salir)"
  echo "  help          Muestra esta ayuda"
  echo ""
  echo "Environment variables:"
  echo "  DB_HOST     PostgreSQL host (default: localhost)"
  echo "  DB_PORT     PostgreSQL port (default: 5432)"
  echo "  DB_USER     PostgreSQL user (default: postgres)"
  echo "  DB_PASSWORD PostgreSQL password"
  echo ""
  echo "Examples:"
  echo "  $0 start              # Iniciar ambos servidores (localhost)"
  echo "  $0 start:network      # Frontend accesible desde otros devices"
  echo "  $0 status             # Ver estado"
  echo "  $0 logs               # Ver logs en tiempo real"
  echo "  $0 stop               # Detener"
  echo "  DB_HOST=192.168.1.5 $0 start  # PostgreSQL remoto"
  exit 0
}

# --- Main ---
case "${1:-help}" in
  start)
    do_start
    ;;
  start:network)
    do_start true
    ;;
  stop)
    do_stop
    ;;
  status)
    do_status
    ;;
  restart)
    do_restart
    ;;
  logs)
    do_logs
    ;;
  help)
    show_help
    ;;
  *)
    echo "Unknown command: $1"
    echo "Usage: $0 [start|start:network|stop|status|restart|logs|help]"
    exit 1
    ;;
esac

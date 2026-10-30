#!/bin/bash
# =============================================================================
# ecomdelivery — Test Runner Script
#
# Usage:
#   ./scripts/run-all-tests.sh [unit|docker|help] [options]
#
# Modes:
#   unit    Backend lint + Jest + Frontend tests + lint + build + synthetic health
#   docker  Validate the Docker Compose config (no build)
#   help    Show this help message
#
# Options:
#   --skip-health      Skip synthetic health checks
#   --skip-frontend    Skip frontend lint + build
#   --skip-lint        Skip lint (backend + frontend)
#   --quiet            Minimal output: only pass/fail summary and errors
#   --verbose          Full output: stack traces, console logs, all details
#
# Behavior (auto-lift):
#   unit    Auto-lifts the backend if needed for synthetic health
#
# Examples:
#   ./scripts/run-all-tests.sh unit                  # Full unit battery
#   ./scripts/run-all-tests.sh unit --quiet          # Only pass/fail summary
#   ./scripts/run-all-tests.sh unit --verbose        # Stack traces on failures
#   ./scripts/run-all-tests.sh unit --skip-health    # No backend needed
#   ./scripts/run-all-tests.sh docker                # Validate compose config
# =============================================================================

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/.." && pwd)"

MODE="${1:-unit}"
SKIP_HEALTH=false
SKIP_FRONTEND=false
SKIP_LINT=false
QUIET=false
VERBOSE_OUTPUT=false

# --- Parse args ---
for arg in "$@"; do
  case $arg in
    --skip-health)   SKIP_HEALTH=true ;;
    --skip-frontend) SKIP_FRONTEND=true ;;
    --skip-lint)     SKIP_LINT=true ;;
    --quiet)         QUIET=true ;;
    --verbose)       VERBOSE_OUTPUT=true ;;
    unit|docker|help)
      MODE="$arg"
      ;;
  esac
done

# --- Helper: wait for port ---
wait_for_port() {
  local port="$1"
  local name="$2"
  local max_wait=20
  local waited=0
  printf "Waiting for %s on port %s..." "$name" "$port"
  while ! (echo >/dev/tcp/localhost/"$port") 2>/dev/null; do
    sleep 1
    waited=$((waited + 1))
    printf "."
    if [ $waited -ge $max_wait ]; then
      echo ""
      echo "ERROR: $name did not start on port $port after ${max_wait}s"
      return 1
    fi
  done
  echo " ready!"
  return 0
}

# --- Helper: check if port is listening ---
port_is_up() {
  (echo >/dev/tcp/localhost/"$1") 2>/dev/null
}

# --- Server management ---
start_backend() {
  echo ""
  echo "=== Starting backend (port 5000) ==="
  "$SCRIPT_DIR/dev.sh" start
  wait_for_port 5000 "Backend" || { echo "Backend failed to start"; exit 1; }
  echo "=== Backend ready ==="
}

stop_servers() {
  echo ""
  echo "=== Stopping servers ==="
  "$SCRIPT_DIR/dev.sh" stop
}

# --- Auto-lift: unit mode needs the backend for synthetic health ---
auto_lift_unit() {
  if [ "$SKIP_HEALTH" = "true" ]; then
    return
  fi
  if port_is_up 5000; then
    return
  fi
  echo ""
  echo "Note: Synthetic health needs backend — auto-lifting backend..."
  trap stop_servers EXIT
  start_backend
}

# --- Test steps ---
run_backend() {
  if [ "$SKIP_LINT" != "true" ]; then
    echo ""
    echo "=== Backend Lint ==="
    (cd "$PROJECT_ROOT/backend" && npm run lint)
  else
    echo ""
    echo "=== Backend Lint (skipped) ==="
  fi

  echo ""
  echo "=== Backend Tests ==="
  if [ "$QUIET" = "true" ]; then
    local status=0
    set +e
    output=$(cd "$PROJECT_ROOT/backend" && npm test -- --silent 2>&1)
    status=$?
    set -e
    echo "$output" | grep -E "^(Test Suites|Tests)" | tail -3 || true
    if [ "$status" -ne 0 ]; then
      echo ""
      echo "--- Failing tests ---"
      echo "$output" | grep -E "FAIL ●" | sed 's/ at.*//' | head -20 || true
    fi
    return "$status"
  elif [ "$VERBOSE_OUTPUT" = "true" ]; then
    (cd "$PROJECT_ROOT/backend" && npm test -- --verbose --no-silent)
  else
    (cd "$PROJECT_ROOT/backend" && npm test)
  fi
}

run_frontend() {
  if [ "$SKIP_FRONTEND" = "true" ]; then
    echo ""
    echo "=== Frontend tests + lint + build (skipped) ==="
    return
  fi

  if [ "$SKIP_LINT" != "true" ]; then
    echo ""
    echo "=== Frontend Lint ==="
    (cd "$PROJECT_ROOT/frontend" && npm run lint)
  else
    echo ""
    echo "=== Frontend Lint (skipped) ==="
  fi

  echo ""
  echo "=== Frontend Tests ==="
  (cd "$PROJECT_ROOT/frontend" && npm test)

  echo ""
  echo "=== Frontend Build ==="
  (cd "$PROJECT_ROOT/frontend" && npm run build)
}

run_health() {
  if [ "$SKIP_HEALTH" = "true" ]; then
    echo ""
    echo "=== Synthetic Health Checks (skipped) ==="
    return
  fi

  echo ""
  echo "=== Synthetic Health Checks (localhost:5000) ==="
  if [ "$QUIET" = "true" ]; then
    (cd "$PROJECT_ROOT" && VERBOSE=false node scripts/synthetic-check.js)
  else
    (cd "$PROJECT_ROOT" && node scripts/synthetic-check.js)
  fi
}

run_docker() {
  echo ""
  echo "=== Docker Compose config ==="
  (cd "$PROJECT_ROOT" && docker compose config --quiet && echo "OK")
}

run_unit() {
  run_backend
  run_frontend
  run_health
}

show_help() {
  echo "ecomdelivery — Test Runner Script"
  echo ""
  echo "Usage:"
  echo "  $0 [unit|docker|help] [options]"
  echo ""
  echo "Modes:"
  echo "  unit    Backend lint + Jest + Frontend tests + lint + build + synthetic health"
  echo "  docker  Validate the Docker Compose config (no build)"
  echo "  help    Show this help message"
  echo ""
  echo "Options:"
  echo "  --skip-health      Skip synthetic health checks"
  echo "  --skip-frontend    Skip frontend lint + build"
  echo "  --skip-lint        Skip lint (backend + frontend)"
  echo "  --quiet            Minimal output: only pass/fail summary and errors"
  echo "  --verbose          Full output: stack traces, console logs, all details"
  echo ""
  echo "Examples:"
  echo "  $0 unit                  # Auto-lifts backend if needed"
  echo "  $0 unit --quiet          # Quiet: only pass/fail summary"
  echo "  $0 unit --verbose        # Verbose: stack traces on failures"
  echo "  $0 unit --skip-health    # No backend needed"
  echo "  $0 docker                # Validate compose config"
  exit 0
}

case "$MODE" in
  unit)
    echo "Mode: unit"
    auto_lift_unit
    run_unit
    ;;
  docker)
    echo "Mode: docker"
    run_docker
    ;;
  help)
    show_help
    ;;
  *)
    echo "Unknown mode: $MODE"
    echo "Usage: $0 [unit|docker|help]"
    exit 1
    ;;
esac

echo ""
echo "========================================"
echo " Selected checks passed successfully!"
echo "========================================"

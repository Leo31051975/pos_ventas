#!/usr/bin/env bash
# ============================================================
# start-backend.sh — Levanta el backend PHP en localhost:8080
# Usa el servidor built-in de PHP (NO recomendado para producción,
# perfecto para desarrollo local).
# ============================================================
set -euo pipefail

PORT="${PORT:-8080}"
HOST="${HOST:-127.0.0.1}"

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
BACKEND_DIR="$ROOT_DIR/backend"

if ! command -v php >/dev/null 2>&1; then
  echo "ERROR: php no encontrado. Instala PHP 8.1+." >&2
  exit 1
fi

# Asegurar config.php
if [ ! -f "$BACKEND_DIR/config.php" ]; then
  echo ">> No existe config.php — creando desde config.example.php"
  cp "$BACKEND_DIR/config.example.php" "$BACKEND_DIR/config.php"
  echo "   Edita $BACKEND_DIR/config.php para ajustar credenciales de MySQL."
fi

cd "$BACKEND_DIR/public"
echo ">> Servidor PHP corriendo en http://$HOST:$PORT  (Ctrl+C para detener)"
echo ">> Ruteo: todas las requests pasan por public/index.php"
exec php -S "$HOST:$PORT" index.php

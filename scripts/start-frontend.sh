#!/usr/bin/env bash
# ============================================================
# start-frontend.sh — Instala dependencias (si falta) y arranca React
# ============================================================
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
FRONT_DIR="$ROOT_DIR/frontend"

if ! command -v yarn >/dev/null 2>&1; then
  echo "ERROR: yarn no encontrado. Instala con: npm install -g yarn" >&2
  exit 1
fi

cd "$FRONT_DIR"

# .env si no existe
if [ ! -f ".env" ]; then
  cp .env.example .env
  echo ">> .env creado desde .env.example (REACT_APP_BACKEND_URL=http://localhost:8080)"
fi

if [ ! -d "node_modules" ]; then
  echo ">> Instalando dependencias (yarn install)…"
  yarn install
fi

echo ">> Frontend en http://localhost:3000  (Ctrl+C para detener)"
exec yarn start

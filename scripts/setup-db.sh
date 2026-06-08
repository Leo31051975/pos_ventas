#!/usr/bin/env bash
# ============================================================
# setup-db.sh — Crea la base de datos VentasPOS y carga schema + seed
# ============================================================
set -euo pipefail

DB_NAME="${DB_NAME:-ventaspos}"
DB_USER="${DB_USER:-root}"
DB_HOST="${DB_HOST:-127.0.0.1}"
DB_PORT="${DB_PORT:-3306}"

ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
DB_DIR="$ROOT_DIR/database"

if ! command -v mysql >/dev/null 2>&1; then
  echo "ERROR: mysql client no encontrado. Instala MySQL client primero." >&2
  exit 1
fi

echo ">> Creando base de datos '$DB_NAME' (si no existe)…"
mysql -u "$DB_USER" -p -h "$DB_HOST" -P "$DB_PORT" \
  -e "CREATE DATABASE IF NOT EXISTS $DB_NAME CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

echo ">> Cargando 01_schema.sql…"
mysql -u "$DB_USER" -p -h "$DB_HOST" -P "$DB_PORT" "$DB_NAME" < "$DB_DIR/01_schema.sql"

echo ">> Cargando 02_seed.sql…"
mysql -u "$DB_USER" -p -h "$DB_HOST" -P "$DB_PORT" "$DB_NAME" < "$DB_DIR/02_seed.sql"

echo ""
echo "✅ Base de datos '$DB_NAME' lista."
echo ""
echo "Verifica con:"
echo "  mysql -u $DB_USER -p $DB_NAME -e \"SELECT codigo, nombre FROM productos;\""

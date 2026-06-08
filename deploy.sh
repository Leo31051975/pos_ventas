#!/bin/bash
# ============================================================
# VentasPOS — Script de Deploy a Producción
# ============================================================
# Uso:
#   1. Subir carpeta al VPS (git clone o rsync)
#   2. ssh usuario@vps
#   3. cd /ruta/a/pos_ventas
#   4. ./deploy.sh
# ============================================================

set -euo pipefail

echo "=== VentasPOS — Deploy a Producción ==="

# Verificar .env
if [ ! -f .env ]; then
    echo "ERROR: No existe .env. Copia desde .env.prod.example:"
    echo "  cp .env.prod.example .env && nano .env"
    exit 1
fi

# Cargar .env
export $(grep -v '^\s*#' .env | xargs)

echo "1. Construyendo imágenes..."
docker compose -f docker-compose.prod.yml build

echo "2. Deteniendo servicios previos..."
docker compose -f docker-compose.prod.yml down --remove-orphans || true

echo "3. Iniciando servicios..."
docker compose -f docker-compose.prod.yml up -d

echo "4. Esperando que MariaDB esté saludable..."
sleep 10
docker compose -f docker-compose.prod.yml exec mariadb mariadb-admin ping --silent -u root -p"${DB_ROOT_PASSWORD}" 2>/dev/null || \
    echo "   Esperando más tiempo..."
sleep 10

echo "5. Verificando backend..."
curl -sf https://${DOMAIN}/api/productos > /dev/null && echo "   ✅ Backend respondiendo" || echo "   ⚠️ Backend no responde aún"

echo "6. Verificando frontend..."
curl -sf https://${DOMAIN} > /dev/null && echo "   ✅ Frontend respondiendo" || echo "   ⚠️ Frontend no responde aún"

echo ""
echo "=== Deploy completado ==="
echo "Frontend: https://${DOMAIN}"
echo "Backend:  https://${DOMAIN}/api"
echo "Logs:     docker compose -f docker-compose.prod.yml logs -f"

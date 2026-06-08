# VentasPOS — Export PHP + MySQL

Este directorio contiene una **implementación de referencia** del backend en **PHP 8.1+** con **MySQL 8.0+**. Está pensado para desplegarse en tu propio servidor (Apache/Nginx + PHP-FPM + MySQL).

## Requisitos

- PHP ≥ 8.1 con extensiones: `pdo_mysql`, `mbstring`, `json`, `openssl`
- MySQL ≥ 8.0 (o MariaDB 10.6+)
- Composer (opcional — no usamos dependencias externas; JWT y bcrypt están escritos en vanilla PHP + funciones nativas)

## Estructura

```
php_export/
├── README.md                 ← este archivo
├── schema.sql                ← DDL completo de MySQL (tablas + índices + FKs)
├── seed.sql                  ← datos iniciales (usuarios demo)
├── config.example.php        ← copia a config.php y ajusta credenciales
├── public/
│   └── index.php             ← entry point (front controller / router)
├── lib/
│   ├── db.php                ← conexión PDO singleton
│   ├── jwt.php               ← encode / decode JWT (HS256)
│   ├── auth.php              ← middleware de autenticación y roles
│   └── helpers.php           ← JSON I/O, respuestas, validación
└── api/
    ├── auth.php              ← /api/auth/*
    ├── users.php             ← /api/users/*
    ├── clientes.php          ← /api/clientes/*
    ├── proveedores.php       ← /api/proveedores/*
    ├── productos.php         ← /api/productos/*
    ├── ventas.php            ← /api/ventas/*
    ├── compras.php           ← /api/compras/*
    ├── reportes.php          ← /api/reportes/*
    ├── dashboard.php         ← /api/dashboard/*
    └── barcode.php           ← /api/barcode/*
```

## Instalación

```bash
# 1. Crear base de datos
mysql -u root -p -e "CREATE DATABASE ventaspos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 2. Cargar schema
mysql -u root -p ventaspos < schema.sql
mysql -u root -p ventaspos < seed.sql

# 3. Configurar credenciales
cp config.example.php config.php
# edita config.php → DB_HOST, DB_NAME, DB_USER, DB_PASS, JWT_SECRET

# 4. Apuntar Apache/Nginx al directorio /public
# Apache: DocumentRoot /ruta/php_export/public
# Nginx: root /ruta/php_export/public;  try_files $uri /index.php?$query_string;

# 5. Asegurar que todas las peticiones llegan a index.php (ejemplo .htaccess):
#    RewriteEngine On
#    RewriteCond %{REQUEST_FILENAME} !-f
#    RewriteRule ^ index.php [QSA,L]
```

## Credenciales demo (tras correr `seed.sql`)

| Email | Password | Rol |
|---|---|---|
| admin@ventaspos.com | Admin123! | admin |
| vendedor@ventaspos.com | Vendedor123! | vendedor |
| almacen@ventaspos.com | Almacen123! | almacenista |

## Equivalencia con el backend FastAPI

Todos los endpoints del backend FastAPI (`/app/backend/server.py`) están implementados con **los mismos paths, verbos HTTP, estructura de request/response y reglas de autorización por rol**. El frontend React actual puede apuntar al backend PHP cambiando únicamente `REACT_APP_BACKEND_URL`.

- Autenticación: JWT en cookies httpOnly (`access_token`, `refresh_token`). `samesite=None; secure` para cross-site (requiere HTTPS en producción).
- Passwords: `password_hash(PASSWORD_BCRYPT)`.
- Ventas / Compras: ajustan inventario (`stock_kilos`, `stock_piezas`, `stock_cajas`) dentro de transacciones MySQL (`START TRANSACTION` / `COMMIT`).
- Cancelación: revierte el inventario en transacción.
- Parser de código de barras: mismo algoritmo con posiciones 1-indexed leídas del `barcode_config` del proveedor.
- Reportes: queries SQL agregadas (`GROUP BY`, `SUM`, `COUNT`).

## Notas

- Folios (`V-000001`, `C-000001`) se generan con `SELECT COUNT(*) ... FOR UPDATE` dentro de la transacción → seguro bajo concurrencia.
- CORS: responde a `OPTIONS` y agrega headers `Access-Control-Allow-Credentials: true` + `Access-Control-Allow-Origin: <FRONTEND_URL>`.

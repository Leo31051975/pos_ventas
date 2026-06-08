# VentasPOS — Implementación Local

Sistema POS/ERP completo en español. Esta carpeta contiene **todo lo necesario** para correr el proyecto en tu máquina local.

> Stack: **React 19** (frontend) + **PHP 8.1+** (backend) + **MySQL 8.0+** (base de datos relacional).

---

## 🚀 Opción A — Con Docker (recomendado, 1 comando)

Si tienes **Docker** + **Docker Compose** instalados:

```bash
cd implementacion
docker compose up -d
```

Eso es todo. La primera vez tarda 2-4 minutos (descarga imágenes + build). Después:

- Frontend:    **http://localhost:3000**
- Backend:     **http://localhost:8080/api/**
- phpMyAdmin:  **http://localhost:8081**  (usuario `root` / pwd `ventaspos_root`)
- MariaDB:     **localhost:3306**         (usuario `root` / pwd `ventaspos_root`)

> **El stack Docker es equivalente a XAMPP**: Apache + MariaDB + PHP 8.2 + phpMyAdmin, todo en contenedores. Si prefieres XAMPP nativo en Windows, ve al `INSTALL.md`.

### Comandos útiles
```bash
docker compose logs -f                    # ver logs en vivo de todos los servicios
docker compose logs -f frontend           # solo el frontend
docker compose restart backend            # reiniciar backend
docker compose down                       # detener (conserva datos de MariaDB)
docker compose down -v                    # detener Y BORRAR volumen de MariaDB
docker compose exec mariadb mariadb -u root -pventaspos_root ventaspos   # CLI de MariaDB
```

Login demo: `admin@ventaspos.com / Admin123!`

### ¿Qué levanta el docker-compose?
- **ventaspos-mariadb**: MariaDB 10.11 (la misma BD que XAMPP usa) con `01_schema.sql` + `02_seed.sql` cargados automáticamente al primer arranque (persistidos en el volumen `mariadb_data`).
- **ventaspos-phpmyadmin**: phpMyAdmin 5.2 (UI web idéntica a la de XAMPP) en http://localhost:8081.
- **ventaspos-backend**: PHP 8.2 + Apache con `pdo_mysql`, `mbstring`, `curl`. mod_rewrite + `AllowOverride All` activos. DocumentRoot → `backend/public/`.
- **ventaspos-frontend**: Node 20 corriendo `yarn start` (dev server con hot reload).

---

## 🔧 Opción B — Sin Docker (XAMPP en Windows)

Para instalación nativa en **Windows con XAMPP** (Apache + MariaDB + PHP), revisa la guía detallada **`INSTALL.md`**.

Resumen rápido:
1. Descarga e instala XAMPP 8.2.x desde apachefriends.org.
2. Inicia Apache y MySQL desde el XAMPP Control Panel.
3. Importa `database/01_schema.sql` + `02_seed.sql` desde phpMyAdmin (http://localhost/phpmyadmin).
4. Copia `backend/` a `C:\xampp\htdocs\ventaspos\` y crea `config.php`.
5. Instala Node.js LTS + Yarn (XAMPP no los incluye).
6. Configura `frontend/.env` y corre `yarn install && yarn start`.

> **Si estás en Linux/Mac**, también puedes usar PHP/MySQL nativos. Los scripts en `scripts/setup-db.sh`, `scripts/start-backend.sh` y `scripts/start-frontend.sh` automatizan los 3 pasos. Ver `INSTALL.md` para detalles.

---

## 🗂️ Estructura

```
implementacion/
├── README.md                ← este archivo
├── INSTALL.md               ← guía detallada paso a paso (sin Docker)
├── docker-compose.yml       ← orquestación MySQL + PHP + React
├── Dockerfile.backend       ← imagen PHP 8.2 + Apache
├── Dockerfile.frontend      ← imagen Node 20 + yarn
├── .dockerignore
├── .gitignore
├── backend/                 ← API PHP (10 endpoints)
│   ├── public/index.php
│   ├── public/.htaccess
│   ├── api/
│   ├── lib/
│   └── config.example.php   ← lee env vars con defaults sanos
├── frontend/                ← SPA React
│   ├── src/
│   ├── package.json
│   └── .env.example
├── database/
│   ├── 01_schema.sql        ← DDL (11 tablas + FKs + índices)
│   ├── 02_seed.sql          ← 3 clientes, 2 proveedores, 5 productos
│   └── README.md
└── scripts/
    ├── setup-db.{sh,bat}
    ├── start-backend.{sh,bat}
    └── start-frontend.{sh,bat}
```

---

## 🔑 Cuentas demo

| Email | Password | Rol |
|---|---|---|
| `admin@ventaspos.com` | `Admin123!` | admin |
| `vendedor@ventaspos.com` | `Vendedor123!` | vendedor |
| `almacen@ventaspos.com` | `Almacen123!` | almacenista |

Se crean automáticamente la **primera vez** que llegue un request al backend.

---

## ✨ Funcionalidades

- ✅ Login email/password (JWT httpOnly)
- ✅ Catálogos: Clientes, Proveedores, Productos, Usuarios
- ✅ Inventario en **kilos / piezas / cajas** (3 unidades simultáneas)
- ✅ Ventas + Compras con escaneo barcode/QR (cámara + manual)
- ✅ Parser de barcode parametrizable por proveedor
- ✅ Pagos: efectivo, transferencia, tarjeta (referencia manual)
- ✅ Borrado por línea + cancelación completa (revierte inventario)
- ✅ Reportes: ventas por cliente, compras por proveedor, inventario, ventas por producto
- ✅ Tickets 80mm térmico: detallado/agrupado, imprimir + PDF + compartir
- ✅ Modo oscuro (toggle + preferencia del sistema)
- ✅ Roles: admin / vendedor / almacenista

---

## 🛠️ Configuración por variables de entorno

El backend lee estas env vars (usadas por `docker-compose.yml`):

| Variable | Default | Descripción |
|---|---|---|
| `DB_HOST` | `127.0.0.1` | Host MySQL (en Docker: `mysql`) |
| `DB_PORT` | `3306` | Puerto MySQL |
| `DB_NAME` | `ventaspos` | Nombre de la base |
| `DB_USER` | `root` | Usuario MySQL |
| `DB_PASSWORD` | `` | Password MySQL |
| `JWT_SECRET` | *(dev fallback)* | Clave HS256 para firmar tokens |
| `ADMIN_EMAIL` | `admin@ventaspos.com` | Admin seed |
| `ADMIN_PASSWORD` | `Admin123!` | Password admin seed |
| `FRONTEND_URL` | `http://localhost:3000` | URL exacta para CORS con cookies |
| `COOKIE_SECURE` | `false` | `true` en producción HTTPS |
| `COOKIE_SAMESITE` | `Lax` | `None` en producción cross-site |

En instalación nativa, copia `config.example.php` → `config.php` y ajusta (o exporta las env vars antes de arrancar PHP).

---

## 🐛 Troubleshooting

**Docker: `failed to compute cache key: "/frontend/yarn.lock": not found`**
El archivo `frontend/yarn.lock` no llegó a tu máquina (puede pasar al descomprimir un ZIP, o si tu `.gitignore` lo excluye). Soluciones:
1. Verifica que existe: `dir implementacion\frontend\yarn.lock` (Windows) o `ls implementacion/frontend/yarn.lock` (Linux/Mac).
2. Si NO existe, el Dockerfile actual **funciona igual** (lo genera durante `yarn install`). Solo asegúrate de tener el Dockerfile.frontend actualizado (con `yarn.lock*` con asterisco).
3. Si quieres regenerarlo manualmente antes del build:
   ```bash
   cd implementacion/frontend
   yarn install   # crea yarn.lock localmente
   cd ..
   docker compose up -d --build
   ```

**Docker: `port is already allocated` en 3306/8080/3000/8081**
Cambia los puertos en `docker-compose.yml` (`"8082:80"` etc) o detén el servicio local que los ocupa. Comando útil en Windows: `netstat -ano | findstr :3306`.

**Docker: MariaDB arranca pero el backend no conecta**
- Verifica logs: `docker compose logs mariadb`
- La primera vez tarda ~30s en estar listo (el healthcheck espera).

**Docker: cambié `01_schema.sql` pero no se aplica**
Los scripts de init solo corren con el volumen VACÍO. Ejecuta: `docker compose down -v && docker compose up -d`.

**Docker en Windows: errores con CRLF**
Si los scripts `.sh` de `scripts/` fallan dentro de un contenedor por finales de línea Windows: `git config --global core.autocrlf input` y vuelve a clonar/copiar.

**Nativo: `PDOException: could not find driver`**
Falta la extensión `pdo_mysql`. Ubuntu: `sudo apt install php-mysql`. Mac: ya viene con Homebrew. Windows XAMPP: en `C:\xampp\php\php.ini` quita el `;` de `;extension=pdo_mysql`.

**Nativo: CORS error en consola del navegador**
Verifica que `FRONTEND_URL` (env var en Docker, o `frontend_url` en `config.php` nativo) coincida EXACTO con la URL desde la que abres el frontend (incluye protocolo, host y puerto).

---

## 📚 Más documentación
- `INSTALL.md` — guía detallada paso a paso (sin Docker)
- `database/README.md` — esquema y datos demo
- `backend/README.md` — equivalencias con el backend FastAPI original

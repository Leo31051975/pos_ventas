# Base de datos — VentasPOS

## Archivos
- `01_schema.sql` — DDL completo (tablas + FKs + índices)
- `02_seed.sql` — datos demo de catálogos (clientes, proveedores, productos)

## Crear la base manualmente

```bash
mysql -u root -p -e "CREATE DATABASE ventaspos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root -p ventaspos < 01_schema.sql
mysql -u root -p ventaspos < 02_seed.sql
```

O ejecuta el script automatizado:
```bash
../scripts/setup-db.sh        # Linux/Mac
..\scripts\setup-db.bat       # Windows
```

## Usuarios demo (creados automáticamente en el primer request)
- `admin@ventaspos.com` / `Admin123!` — admin
- `vendedor@ventaspos.com` / `Vendedor123!` — vendedor
- `almacen@ventaspos.com` / `Almacen123!` — almacenista

## Verificar
```bash
mysql -u root -p ventaspos -e "SELECT codigo, nombre, stock_kilos, stock_piezas, stock_cajas FROM productos;"
```

Debe devolver 5 productos demo.

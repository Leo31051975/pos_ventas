-- ============================================================
-- VentasPOS — MySQL schema (relational, equivalent to MongoDB backend)
-- MySQL 8.0+ / MariaDB 10.6+
-- ============================================================
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS venta_items;
DROP TABLE IF EXISTS ventas;
DROP TABLE IF EXISTS compra_items;
DROP TABLE IF EXISTS compras;
DROP TABLE IF EXISTS productos;
DROP TABLE IF EXISTS proveedores;
DROP TABLE IF EXISTS clientes;
DROP TABLE IF EXISTS password_reset_tokens;
DROP TABLE IF EXISTS login_attempts;
DROP TABLE IF EXISTS users;

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE users (
  id              CHAR(36)      NOT NULL PRIMARY KEY,
  email           VARCHAR(190)  NOT NULL UNIQUE,
  name            VARCHAR(150)  NOT NULL,
  role            ENUM('admin','vendedor','almacenista') NOT NULL DEFAULT 'vendedor',
  password_hash   VARCHAR(255)  NOT NULL DEFAULT '',
  auth_provider   ENUM('password','google') NOT NULL DEFAULT 'password',
  created_at      DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_users_role ON users(role);

-- ============================================================
-- LOGIN ATTEMPTS (brute force protection)
-- ============================================================
CREATE TABLE login_attempts (
  identifier    VARCHAR(255) NOT NULL PRIMARY KEY,   -- "ip:email"
  count         INT           NOT NULL DEFAULT 0,
  last_attempt  DATETIME(6)   NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- PASSWORD RESET
-- ============================================================
CREATE TABLE password_reset_tokens (
  token        VARCHAR(128) NOT NULL PRIMARY KEY,
  user_id      CHAR(36)     NOT NULL,
  used         TINYINT(1)   NOT NULL DEFAULT 0,
  expires_at   DATETIME(6)  NOT NULL,
  created_at   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- CLIENTES
-- ============================================================
CREATE TABLE clientes (
  id           CHAR(36)     NOT NULL PRIMARY KEY,
  nombre       VARCHAR(200) NOT NULL,
  rfc          VARCHAR(32)  NOT NULL DEFAULT '',
  email        VARCHAR(190) NOT NULL DEFAULT '',
  telefono     VARCHAR(32)  NOT NULL DEFAULT '',
  direccion    VARCHAR(500) NOT NULL DEFAULT '',
  created_at   DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_clientes_nombre ON clientes(nombre);

-- ============================================================
-- PROVEEDORES (incluye config del parser de código de barras)
-- ============================================================
CREATE TABLE proveedores (
  id             CHAR(36)     NOT NULL PRIMARY KEY,
  nombre         VARCHAR(200) NOT NULL,
  rfc            VARCHAR(32)  NOT NULL DEFAULT '',
  email          VARCHAR(190) NOT NULL DEFAULT '',
  telefono       VARCHAR(32)  NOT NULL DEFAULT '',
  direccion      VARCHAR(500) NOT NULL DEFAULT '',
  bc_enabled     TINYINT(1)   NOT NULL DEFAULT 0,
  bc_code_start  SMALLINT     NOT NULL DEFAULT 2,   -- 1-indexed
  bc_code_length SMALLINT     NOT NULL DEFAULT 4,
  bc_kg_start    SMALLINT     NOT NULL DEFAULT 12,
  bc_kg_length   SMALLINT     NOT NULL DEFAULT 2,
  bc_gr_start    SMALLINT     NOT NULL DEFAULT 15,
  bc_gr_length   SMALLINT     NOT NULL DEFAULT 2,
  bc_ver_start   SMALLINT     NOT NULL DEFAULT 18,
  bc_ver_length  SMALLINT     NOT NULL DEFAULT 2,
  bc_ver_value   VARCHAR(20)  NOT NULL DEFAULT '',
  bc_pz_start    SMALLINT     NOT NULL DEFAULT 0,
  bc_pz_length   SMALLINT     NOT NULL DEFAULT 0,
  bc_pv_start    SMALLINT     NOT NULL DEFAULT 0,
  bc_pv_length   SMALLINT     NOT NULL DEFAULT 0,
  created_at     DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_proveedores_nombre ON proveedores(nombre);

-- ============================================================
-- PRODUCTOS
-- ============================================================
CREATE TABLE productos (
  id                CHAR(36)       NOT NULL PRIMARY KEY,
  codigo            VARCHAR(64)    NOT NULL UNIQUE,
  nombre            VARCHAR(255)   NOT NULL,
  descripcion       VARCHAR(500)   NOT NULL DEFAULT '',
  proveedor_id      CHAR(36)       NULL,
  unidad_principal  ENUM('kilos','piezas','cajas') NOT NULL DEFAULT 'piezas',
  multi_inventario  TINYINT(1)     NOT NULL DEFAULT 0,
  cantidad_empaque  DECIMAL(10,3)  NOT NULL DEFAULT 1,
  precio_venta      DECIMAL(12,2)  NOT NULL DEFAULT 0,
  precio_compra     DECIMAL(12,2)  NOT NULL DEFAULT 0,
  stock_kilos       DECIMAL(14,3)  NOT NULL DEFAULT 0,
  stock_piezas      DECIMAL(14,2)  NOT NULL DEFAULT 0,
  stock_cajas       DECIMAL(14,2)  NOT NULL DEFAULT 0,
  created_at        DATETIME(6)    NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (proveedor_id) REFERENCES proveedores(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_productos_nombre ON productos(nombre);
CREATE INDEX idx_productos_proveedor ON productos(proveedor_id);

-- ============================================================
-- VENTAS
-- ============================================================
CREATE TABLE ventas (
  id                CHAR(36)      NOT NULL PRIMARY KEY,
  folio             VARCHAR(20)   NOT NULL UNIQUE,
  cliente_id        CHAR(36)      NULL,
  cliente_nombre    VARCHAR(200)  NOT NULL DEFAULT '',
  created_by        CHAR(36)      NOT NULL,
  created_by_name   VARCHAR(150)  NOT NULL DEFAULT '',
  metodo_pago       ENUM('efectivo','transferencia','tarjeta') NOT NULL,
  referencia_pago   VARCHAR(100)  NOT NULL DEFAULT '',
  total             DECIMAL(14,2) NOT NULL DEFAULT 0,
  notas             VARCHAR(1000) NOT NULL DEFAULT '',
  status            ENUM('completada','cancelada') NOT NULL DEFAULT 'completada',
  cancelled_at      DATETIME(6)   NULL,
  cancelled_by      CHAR(36)      NULL,
  created_at        DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (cliente_id) REFERENCES clientes(id) ON DELETE SET NULL,
  FOREIGN KEY (created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_ventas_status ON ventas(status);
CREATE INDEX idx_ventas_created ON ventas(created_at);
CREATE INDEX idx_ventas_cliente ON ventas(cliente_id);

CREATE TABLE venta_items (
  id               BIGINT AUTO_INCREMENT PRIMARY KEY,
  venta_id         CHAR(36)      NOT NULL,
  producto_id      CHAR(36)      NOT NULL,
  cantidad_kilos   DECIMAL(14,3) NOT NULL DEFAULT 0,
  cantidad_piezas  DECIMAL(14,2) NOT NULL DEFAULT 0,
  cantidad_cajas   DECIMAL(14,2) NOT NULL DEFAULT 0,
  precio_unitario  DECIMAL(12,2) NOT NULL DEFAULT 0,
  subtotal         DECIMAL(14,2) NOT NULL DEFAULT 0,
  FOREIGN KEY (venta_id)    REFERENCES ventas(id)    ON DELETE CASCADE,
  FOREIGN KEY (producto_id) REFERENCES productos(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_venta_items_venta ON venta_items(venta_id);
CREATE INDEX idx_venta_items_producto ON venta_items(producto_id);

-- ============================================================
-- COMPRAS
-- ============================================================
CREATE TABLE compras (
  id                CHAR(36)      NOT NULL PRIMARY KEY,
  folio             VARCHAR(20)   NOT NULL UNIQUE,
  proveedor_id      CHAR(36)      NOT NULL,
  proveedor_nombre  VARCHAR(200)  NOT NULL DEFAULT '',
  created_by        CHAR(36)      NOT NULL,
  created_by_name   VARCHAR(150)  NOT NULL DEFAULT '',
  metodo_pago       ENUM('efectivo','transferencia','tarjeta') NOT NULL,
  referencia_pago   VARCHAR(100)  NOT NULL DEFAULT '',
  total             DECIMAL(14,2) NOT NULL DEFAULT 0,
  notas             VARCHAR(1000) NOT NULL DEFAULT '',
  status            ENUM('completada','cancelada') NOT NULL DEFAULT 'completada',
  cancelled_at      DATETIME(6)   NULL,
  cancelled_by      CHAR(36)      NULL,
  created_at        DATETIME(6)   NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  FOREIGN KEY (proveedor_id) REFERENCES proveedores(id),
  FOREIGN KEY (created_by)   REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_compras_status ON compras(status);
CREATE INDEX idx_compras_created ON compras(created_at);
CREATE INDEX idx_compras_proveedor ON compras(proveedor_id);

CREATE TABLE compra_items (
  id               BIGINT AUTO_INCREMENT PRIMARY KEY,
  compra_id        CHAR(36)      NOT NULL,
  producto_id      CHAR(36)      NOT NULL,
  cantidad_kilos   DECIMAL(14,3) NOT NULL DEFAULT 0,
  cantidad_piezas  DECIMAL(14,2) NOT NULL DEFAULT 0,
  cantidad_cajas   DECIMAL(14,2) NOT NULL DEFAULT 0,
  precio_unitario  DECIMAL(12,2) NOT NULL DEFAULT 0,
  subtotal         DECIMAL(14,2) NOT NULL DEFAULT 0,
  FOREIGN KEY (compra_id)   REFERENCES compras(id)   ON DELETE CASCADE,
  FOREIGN KEY (producto_id) REFERENCES productos(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_compra_items_compra ON compra_items(compra_id);
CREATE INDEX idx_compra_items_producto ON compra_items(producto_id);

-- ============================================================
-- LOG DE ERRORES (admin only)
-- ============================================================
CREATE TABLE log_errores (
  consecutivo      BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
  id               CHAR(36)     NOT NULL,
  identificacion   ENUM('API','FRONTEND') NOT NULL DEFAULT 'API',
  codigo_error     VARCHAR(64)  NOT NULL DEFAULT '',
  nombre_error     VARCHAR(255) NOT NULL,
  descripcion      TEXT         NOT NULL,
  forma_correccion TEXT         NOT NULL DEFAULT '',
  estatus          ENUM('ACTIVO','SOLUCIONADO','CANCELADO') NOT NULL DEFAULT 'ACTIVO',
  fecha            DATE         NOT NULL,
  hora             TIME         NOT NULL,
  created_at       DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_log_errores_consecutivo ON log_errores(consecutivo);
CREATE INDEX idx_log_errores_estatus ON log_errores(estatus);
CREATE INDEX idx_log_errores_fecha ON log_errores(fecha);
CREATE INDEX idx_log_errores_identificacion ON log_errores(identificacion);

-- ============================================================
-- LOG DE EJECUCIONES (admin only)
-- ============================================================
CREATE TABLE log_ejecuciones (
  id               CHAR(36)     NOT NULL PRIMARY KEY,
  nombre_actividad VARCHAR(255) NOT NULL,
  descripcion      TEXT         NOT NULL,
  fecha            DATE         NOT NULL,
  hora             TIME         NOT NULL,
  created_at       DATETIME(6)  NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE INDEX idx_log_ejecuciones_fecha ON log_ejecuciones(fecha);

SET FOREIGN_KEY_CHECKS = 1;

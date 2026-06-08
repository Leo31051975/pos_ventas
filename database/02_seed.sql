-- ============================================================
-- VentasPOS — Datos demo (02_seed.sql)
-- ============================================================
-- Carga este archivo DESPUÉS de 01_schema.sql.
-- Los usuarios admin/vendedor/almacenista se crean automáticamente
-- en el primer request al backend (ver lib/db.php → seed_users_if_empty).
-- Este archivo solo agrega catálogo de muestra para empezar a probar.
-- ============================================================

USE ventaspos;

-- ---------- CLIENTES ----------
INSERT INTO clientes (id, nombre, rfc, email, telefono, direccion, created_at) VALUES
(UUID(), 'Cliente Mostrador',           '',           '',                          '',           '',                          NOW(6)),
(UUID(), 'Distribuidora El Sol S.A.',   'DSO850101AB1', 'compras@elsol.mx',        '5512345678', 'Av. Reforma 100, CDMX',     NOW(6)),
(UUID(), 'Restaurante La Cosecha',      'RLC900215XY2', 'admin@lacosecha.mx',      '5598765432', 'Calle Madero 45, CDMX',     NOW(6));

-- ---------- PROVEEDORES ----------
-- Proveedor con parser de barcode habilitado, equivalente al ejemplo del problema:
--   barcode '0090010202127560017' (19 chars) → código(2-5)='0900', kg(12-13)='27', gr(15-16)='60', ver(18-19)='17'
INSERT INTO proveedores
  (id, nombre, rfc, email, telefono, direccion,
   bc_enabled, bc_code_start, bc_code_length, bc_kg_start, bc_kg_length,
   bc_gr_start, bc_gr_length, bc_ver_start, bc_ver_length,
   bc_ver_value, bc_pz_start, bc_pz_length, bc_pv_start, bc_pv_length, created_at)
VALUES
(UUID(), 'Empacadora Don Pedro', 'EDP880120ZZ1', 'ventas@donpedro.mx', '5511223344', 'Central de Abastos, CDMX',
 1, 2, 4, 12, 2, 15, 2, 18, 2, '17', 0, 0, 0, 0, NOW(6)),
(UUID(), 'Bodega Frutas y Verduras', 'BFV010101AA1', 'compras@bodegafv.mx', '5599887766', 'Mercado Merced, CDMX',
 0, 2, 4, 12, 2, 15, 2, 18, 2, '', 0, 0, 0, 0, NOW(6));

-- ---------- PRODUCTOS ----------
-- '0900' coincide con el código que el parser extrae del barcode de muestra.
INSERT INTO productos (id, codigo, nombre, descripcion, proveedor_id, unidad_principal,
                       precio_venta, precio_compra, stock_kilos, stock_piezas, stock_cajas, created_at)
VALUES
(UUID(), '0900', 'Manzana Roja Premium', 'Manzana roja seleccionada por kilo',
 (SELECT id FROM proveedores WHERE nombre = 'Empacadora Don Pedro' LIMIT 1),
 'kilos', 49.90, 32.50, 100.000, 0, 0, NOW(6)),
(UUID(), '0901', 'Pera Bartlett',        'Pera importada por kilo',
 (SELECT id FROM proveedores WHERE nombre = 'Empacadora Don Pedro' LIMIT 1),
 'kilos', 65.00, 42.00, 50.000, 0, 0, NOW(6)),
(UUID(), 'COCA600', 'Coca-Cola 600ml',   'Refresco Coca-Cola 600 ml PET',
 NULL, 'piezas', 18.00, 13.00, 0, 240, 0, NOW(6)),
(UUID(), 'AGUA1L', 'Agua Ciel 1L',       'Agua Ciel 1 Litro',
 NULL, 'piezas', 14.00, 9.50, 0, 360, 0, NOW(6)),
(UUID(), 'CAJ-MAN', 'Caja Manzana 18kg', 'Caja de manzana 18 kg',
 (SELECT id FROM proveedores WHERE nombre = 'Empacadora Don Pedro' LIMIT 1),
 'cajas', 850.00, 600.00, 0, 0, 24, NOW(6));

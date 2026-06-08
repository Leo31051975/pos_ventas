<?php
// ============================================================
// /api/reportes/*
// ============================================================
declare(strict_types=1);

$pdo = db();

if ($method !== 'GET') fail(404, 'Reportes endpoint no encontrado', [
    'codigo' => 'ERR-RUTA-005', 'nombre' => 'Método no permitido en reportes',
    'fix' => 'Los reportes solo aceptan GET']);
current_user();

if ($sub === 'ventas-por-cliente') {
    $rows = $pdo->query(
        'SELECT cliente_id, cliente_nombre, SUM(total) AS total, COUNT(*) AS ventas
         FROM ventas WHERE status = \'completada\'
         GROUP BY cliente_id, cliente_nombre ORDER BY total DESC'
    )->fetchAll();
    json_response(array_map(function ($r) {
        return [
            'cliente_id'     => $r['cliente_id'],
            'cliente_nombre' => $r['cliente_nombre'],
            'total'          => (float) $r['total'],
            'ventas'         => (int) $r['ventas'],
        ];
    }, $rows));
}

if ($sub === 'compras-por-proveedor') {
    $rows = $pdo->query(
        'SELECT proveedor_id, proveedor_nombre, SUM(total) AS total, COUNT(*) AS compras
         FROM compras WHERE status = \'completada\'
         GROUP BY proveedor_id, proveedor_nombre ORDER BY total DESC'
    )->fetchAll();
    json_response(array_map(function ($r) {
        return [
            'proveedor_id'     => $r['proveedor_id'],
            'proveedor_nombre' => $r['proveedor_nombre'],
            'total'            => (float) $r['total'],
            'compras'          => (int) $r['compras'],
        ];
    }, $rows));
}

if ($sub === 'inventario') {
    $rows = $pdo->query(
        'SELECT id, codigo, nombre, unidad_principal, stock_kilos, stock_piezas, stock_cajas
         FROM productos ORDER BY nombre ASC'
    )->fetchAll();
    $productos = array_map(function ($r) {
        return [
            'id'               => $r['id'],
            'codigo'           => $r['codigo'],
            'nombre'           => $r['nombre'],
            'unidad_principal' => $r['unidad_principal'],
            'stock_kilos'      => (float) $r['stock_kilos'],
            'stock_piezas'     => (float) $r['stock_piezas'],
            'stock_cajas'      => (float) $r['stock_cajas'],
        ];
    }, $rows);
    json_response([
        'productos' => $productos,
        'totales'   => [
            'total_kilos'  => array_sum(array_column($productos, 'stock_kilos')),
            'total_piezas' => array_sum(array_column($productos, 'stock_piezas')),
            'total_cajas'  => array_sum(array_column($productos, 'stock_cajas')),
        ],
    ]);
}

if ($sub === 'ventas-por-producto') {
    $rows = $pdo->query(
        'SELECT vi.producto_id, p.codigo, p.nombre,
                SUM(vi.cantidad_kilos) AS kilos,
                SUM(vi.cantidad_piezas) AS piezas,
                SUM(vi.cantidad_cajas)  AS cajas,
                SUM(vi.subtotal)        AS total
         FROM venta_items vi
         JOIN ventas v ON v.id = vi.venta_id AND v.status = \'completada\'
         LEFT JOIN productos p ON p.id = vi.producto_id
         GROUP BY vi.producto_id, p.codigo, p.nombre
         ORDER BY total DESC'
    )->fetchAll();
    json_response(array_map(function ($r) {
        return [
            'producto_id' => $r['producto_id'],
            'codigo'      => $r['codigo'] ?? '',
            'nombre'      => $r['nombre'] ?? '(eliminado)',
            'kilos'       => (float) $r['kilos'],
            'piezas'      => (float) $r['piezas'],
            'cajas'       => (float) $r['cajas'],
            'total'       => (float) $r['total'],
        ];
    }, $rows));
}

fail(404, 'Reporte no encontrado', [
    'codigo' => 'ERR-REP-001', 'nombre' => 'Tipo de reporte desconocido',
    'fix' => 'Usar uno de: ventas-por-cliente, compras-por-proveedor, inventario, ventas-por-producto']);

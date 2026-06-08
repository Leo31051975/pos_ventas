<?php
// ============================================================
// /api/productos/*
// ============================================================
declare(strict_types=1);

$pdo = db();

function serialize_producto(array $p): array {
    return [
        'id'               => $p['id'],
        'codigo'           => $p['codigo'],
        'nombre'           => $p['nombre'],
        'descripcion'      => $p['descripcion'],
        'proveedor_id'     => $p['proveedor_id'],
        'unidad_principal' => $p['unidad_principal'],
        'multi_inventario'  => (bool) ($p['multi_inventario'] ?? false),
        'cantidad_empaque'  => (float) ($p['cantidad_empaque'] ?? 1),
        'precio_venta'      => (float) $p['precio_venta'],
        'precio_compra'    => (float) $p['precio_compra'],
        'stock_kilos'      => (float) $p['stock_kilos'],
        'stock_piezas'     => (float) $p['stock_piezas'],
        'stock_cajas'      => (float) $p['stock_cajas'],
        'created_at'       => $p['created_at'],
    ];
}

if ($method === 'GET' && $sub === '') {
    current_user();
    $rows = $pdo->query('SELECT * FROM productos ORDER BY nombre ASC')->fetchAll();
    json_response(array_map('serialize_producto', $rows));
}

if ($method === 'GET' && str_starts_with($sub, 'by-codigo/')) {
    current_user();
    $codigo = substr($sub, strlen('by-codigo/'));
    $st = $pdo->prepare('SELECT * FROM productos WHERE codigo = :c');
    $st->execute([':c' => $codigo]);
    $p = $st->fetch();
    if (!$p) fail(404, 'Producto no encontrado', [
        'codigo' => 'ERR-PROD-001', 'nombre' => 'Producto no existe por código',
        'fix' => 'Verificar que el código del producto sea correcto']);
    json_response(serialize_producto($p));
}

function prod_params(array $b, string $id): array {
    return [
        ':id' => $id,
        ':c'  => (string) require_field($b, 'codigo'),
        ':n'  => (string) require_field($b, 'nombre'),
        ':d'  => (string) ($b['descripcion'] ?? ''),
        ':pr' => !empty($b['proveedor_id']) ? $b['proveedor_id'] : null,
        ':u'  => in_array($b['unidad_principal'] ?? 'piezas', ['kilos', 'piezas', 'cajas'], true) ? $b['unidad_principal'] : 'piezas',
        ':mi' => !empty($b['multi_inventario']) ? 1 : 0,
        ':ce' => (float) ($b['cantidad_empaque'] ?? 1),
        ':pv' => (float) ($b['precio_venta']  ?? 0),
        ':pc' => (float) ($b['precio_compra'] ?? 0),
        ':sk' => (float) ($b['stock_kilos']   ?? 0),
        ':sp' => (float) ($b['stock_piezas']  ?? 0),
        ':sx' => (float) ($b['stock_cajas']   ?? 0),
    ];
}

if ($method === 'POST' && $sub === '') {
    $u = require_role(['admin', 'almacenista']);
    $b = request_body();
    $st = $pdo->prepare('SELECT 1 FROM productos WHERE codigo = :c');
    $st->execute([':c' => $b['codigo'] ?? '']);
    if ($st->fetchColumn()) fail(400, 'Ya existe un producto con ese código', [
        'codigo' => 'ERR-PROD-002', 'nombre' => 'Código de producto duplicado',
        'fix' => 'Usar un código diferente o editar el producto existente']);

    $id = uuidv4();
    $st = $pdo->prepare('INSERT INTO productos
        (id, codigo, nombre, descripcion, proveedor_id, unidad_principal, multi_inventario, cantidad_empaque, precio_venta, precio_compra,
         stock_kilos, stock_piezas, stock_cajas, created_at)
        VALUES (:id, :c, :n, :d, :pr, :u, :mi, :ce, :pv, :pc, :sk, :sp, :sx, :t)');
    $p = prod_params($b, $id); $p[':t'] = now_iso();
    $st->execute($p);
    $row = $pdo->prepare('SELECT * FROM productos WHERE id = :id'); $row->execute([':id' => $id]);

    log_ejecucion($pdo, 'Producto creado', "Código {$b['codigo']} — {$b['nombre']} por {$u['name']}");
    json_response(serialize_producto($row->fetch()));
}

if ($method === 'PUT' && $sub !== '') {
    $u = require_role(['admin', 'almacenista']);
    $b = request_body();
    $st = $pdo->prepare('UPDATE productos SET
          codigo = :c, nombre = :n, descripcion = :d, proveedor_id = :pr,
          unidad_principal = :u, multi_inventario = :mi, cantidad_empaque = :ce,
          precio_venta = :pv, precio_compra = :pc,
          stock_kilos = :sk, stock_piezas = :sp, stock_cajas = :sx
        WHERE id = :id');
    $st->execute(prod_params($b, $sub));
    if ($st->rowCount() === 0) fail(404, 'Producto no encontrado', [
        'codigo' => 'ERR-PROD-003', 'nombre' => 'Producto no existe al actualizar',
        'fix' => 'Verificar el UUID del producto antes de actualizar']);

    log_ejecucion($pdo, 'Producto actualizado', "ID {$sub} — {$b['nombre']} por {$u['name']}");
    json_response(['ok' => true]);
}

if ($method === 'DELETE' && $sub !== '') {
    $u = require_role(['admin', 'almacenista']);
    $st = $pdo->prepare('DELETE FROM productos WHERE id = :id');
    $st->execute([':id' => $sub]);
    if ($st->rowCount() === 0) fail(404, 'Producto no encontrado', [
        'codigo' => 'ERR-PROD-004', 'nombre' => 'Producto no existe al eliminar',
        'fix' => 'Verificar el UUID del producto antes de eliminar']);

    log_ejecucion($pdo, 'Producto eliminado', "ID {$sub} por {$u['name']}");
    json_response(['ok' => true]);
}

fail(404, 'Productos endpoint no encontrado', [
    'codigo' => 'ERR-RUTA-013', 'nombre' => 'Ruta productos inválida',
    'fix' => 'Verificar el método HTTP y la URL del endpoint']);

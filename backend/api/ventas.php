<?php
// ============================================================
// /api/ventas/*
// ============================================================
declare(strict_types=1);

$pdo = db();

if ($method === 'GET' && $sub === '') {
    current_user();
    $rows = $pdo->query('SELECT * FROM ventas ORDER BY created_at DESC LIMIT 1000')->fetchAll();
    foreach ($rows as &$v) { $v['items'] = load_venta_items($pdo, $v['id']); $v['total'] = (float) $v['total']; }
    json_response($rows);
}

if ($method === 'GET' && $sub !== '') {
    current_user();
    $v = null;
    if (str_starts_with($sub, 'V-')) {
        $st = $pdo->prepare('SELECT * FROM ventas WHERE folio = :f');
        $st->execute([':f' => $sub]);
        $v = $st->fetch();
    } else {
        $st = $pdo->prepare('SELECT * FROM ventas WHERE id = :id');
        $st->execute([':id' => $sub]);
        $v = $st->fetch();
    }
    if (!$v) fail(404, 'Venta no encontrada', [
        'codigo' => 'ERR-VENT-003', 'nombre' => 'Venta no existe al consultar',
        'fix' => 'Verificar que el folio o UUID sea correcto']);
    $v['items'] = load_venta_items($pdo, $v['id']);
    $v['total'] = (float) $v['total'];
    json_response($v);
}

if ($method === 'POST' && $sub === '') {
    $u = require_role(['admin', 'vendedor']);
    $b = request_body();
    if (empty($b['items']) || !is_array($b['items'])) fail(400, 'items requerido', [
        'codigo' => 'ERR-VENT-001', 'nombre' => 'Venta sin productos',
        'fix' => 'Agregar al menos un producto al carrito antes de finalizar la venta']);
    if (!in_array($b['metodo_pago'] ?? '', ['efectivo', 'transferencia', 'tarjeta'], true)) fail(400, 'metodo_pago inválido', [
        'codigo' => 'ERR-VENT-002', 'nombre' => 'Método de pago no válido',
        'fix' => 'Usar efectivo, transferencia o tarjeta']);

    $id = uuidv4();
    $cliente_id = $b['cliente_id'] ?? null;
    $cliente_nombre = 'Público en general';
    if ($cliente_id) {
        $st = $pdo->prepare('SELECT nombre FROM clientes WHERE id = :id'); $st->execute([':id' => $cliente_id]);
        $cliente_nombre = $st->fetchColumn() ?: '';
    }

    try {
        $pdo->beginTransaction();
        $folio = next_folio($pdo, 'ventas', 'V');
        $pdo->prepare('INSERT INTO ventas
            (id, folio, cliente_id, cliente_nombre, created_by, created_by_name,
             metodo_pago, referencia_pago, total, notas, status, created_at)
            VALUES (:id, :f, :cid, :cn, :ub, :un, :mp, :rp, :t, :n, \'completada\', :c)')->execute([
            ':id' => $id, ':f' => $folio, ':cid' => $cliente_id, ':cn' => $cliente_nombre,
            ':ub' => $u['id'], ':un' => $u['name'],
            ':mp' => $b['metodo_pago'], ':rp' => (string) ($b['referencia_pago'] ?? ''),
            ':t'  => (float) ($b['total'] ?? 0), ':n' => (string) ($b['notas'] ?? ''), ':c' => now_iso(),
        ]);

        $ins = $pdo->prepare('INSERT INTO venta_items
            (venta_id, producto_id, cantidad_kilos, cantidad_piezas, cantidad_cajas, precio_unitario, subtotal)
            VALUES (:v, :p, :k, :pz, :cj, :pu, :s)');
        foreach ($b['items'] as $it) {
            $ins->execute([
                ':v'  => $id,
                ':p'  => (string) require_field($it, 'producto_id'),
                ':k'  => (float) ($it['cantidad_kilos']  ?? 0),
                ':pz' => (float) ($it['cantidad_piezas'] ?? 0),
                ':cj' => (float) ($it['cantidad_cajas']  ?? 0),
                ':pu' => (float) ($it['precio_unitario'] ?? 0),
                ':s'  => (float) ($it['subtotal']        ?? 0),
            ]);
            adjust_stock($pdo, $it['producto_id'],
                (float) ($it['cantidad_kilos']  ?? 0),
                (float) ($it['cantidad_piezas'] ?? 0),
                (float) ($it['cantidad_cajas']  ?? 0),
                -1);
        }
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }

    $st = $pdo->prepare('SELECT * FROM ventas WHERE id = :id'); $st->execute([':id' => $id]);
    $v = $st->fetch(); $v['items'] = load_venta_items($pdo, $id); $v['total'] = (float) $v['total'];

    log_ejecucion($pdo, 'Venta creada', "Folio {$v['folio']} — {$v['cliente_nombre']} — \${$v['total']} ({$v['metodo_pago']}) por {$u['name']}");
    json_response($v);
}

if ($method === 'POST' && preg_match('#^([^/]+)/cancel$#', $sub, $m)) {
    $u = require_role(['admin', 'vendedor']);
    $vid = $m[1];
    $st = $pdo->prepare('SELECT * FROM ventas WHERE id = :id'); $st->execute([':id' => $vid]);
    $v = $st->fetch();
    if (!$v) fail(404, 'Venta no encontrada', [
        'codigo' => 'ERR-VENT-004', 'nombre' => 'Venta no existe al cancelar',
        'fix' => 'Verificar el folio o UUID de la venta']);
    if ($v['status'] === 'cancelada') fail(400, 'Ya está cancelada', [
        'codigo' => 'ERR-VENT-005', 'nombre' => 'Venta ya fue cancelada',
        'fix' => 'No se puede cancelar una venta que ya está cancelada']);

    $b = request_body();
    try {
        $pdo->beginTransaction();
        foreach (load_venta_items($pdo, $vid) as $it) {
            adjust_stock($pdo, $it['producto_id'], $it['cantidad_kilos'], $it['cantidad_piezas'], $it['cantidad_cajas'], +1);
        }
        $pdo->prepare('UPDATE ventas SET status = \'cancelada\', cancelled_at = :t, cancelled_by = :u, motivo_cancelacion = :m WHERE id = :id')
            ->execute([':t' => now_iso(), ':u' => $u['id'], ':m' => (string) ($b['motivo'] ?? ''), ':id' => $vid]);
        $pdo->commit();
    } catch (Throwable $e) { $pdo->rollBack(); throw $e; }

    log_ejecucion($pdo, 'Venta cancelada', "Folio {$v['folio']} cancelada por {$u['name']}. Motivo: " . ($b['motivo'] ?? ''));
    json_response(['ok' => true]);
}

fail(404, 'Ventas endpoint no encontrado', [
    'codigo' => 'ERR-RUTA-008', 'nombre' => 'Ruta ventas inválida',
    'fix' => 'Verificar método HTTP (GET listar, GET {id}, POST crear, POST {id}/cancel)']);

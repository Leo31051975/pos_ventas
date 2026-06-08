<?php
// ============================================================
// /api/compras/*
// ============================================================
declare(strict_types=1);

$pdo = db();

if ($method === 'GET' && $sub === '') {
    current_user();
    $rows = $pdo->query('SELECT * FROM compras ORDER BY created_at DESC LIMIT 1000')->fetchAll();
    foreach ($rows as &$c) { $c['items'] = load_compra_items($pdo, $c['id']); $c['total'] = (float) $c['total']; }
    json_response($rows);
}

if ($method === 'POST' && $sub === '') {
    $u = require_role(['admin', 'almacenista']);
    $b = request_body();
    $proveedor_id = (string) require_field($b, 'proveedor_id');
    if (empty($b['items']) || !is_array($b['items'])) fail(400, 'items requerido', [
        'codigo' => 'ERR-COMP-002', 'nombre' => 'Compra sin productos',
        'fix' => 'Agregar al menos un producto a la compra']);
    if (!in_array($b['metodo_pago'] ?? '', ['efectivo', 'transferencia', 'tarjeta'], true)) fail(400, 'metodo_pago inválido', [
        'codigo' => 'ERR-COMP-003', 'nombre' => 'Método de pago inválido en compra',
        'fix' => 'Usar efectivo, transferencia o tarjeta']);

    $st = $pdo->prepare('SELECT nombre FROM proveedores WHERE id = :id'); $st->execute([':id' => $proveedor_id]);
    $prov_nombre = $st->fetchColumn() ?: '';

    $id = uuidv4();
    try {
        $pdo->beginTransaction();
        $folio = next_folio($pdo, 'compras', 'C');
        $pdo->prepare('INSERT INTO compras
            (id, folio, proveedor_id, proveedor_nombre, created_by, created_by_name,
             metodo_pago, referencia_pago, total, notas, status, created_at)
            VALUES (:id, :f, :pid, :pn, :ub, :un, :mp, :rp, :t, :n, \'completada\', :c)')->execute([
            ':id' => $id, ':f' => $folio, ':pid' => $proveedor_id, ':pn' => $prov_nombre,
            ':ub' => $u['id'], ':un' => $u['name'],
            ':mp' => $b['metodo_pago'], ':rp' => (string) ($b['referencia_pago'] ?? ''),
            ':t'  => (float) ($b['total'] ?? 0), ':n' => (string) ($b['notas'] ?? ''), ':c' => now_iso(),
        ]);

        $ins = $pdo->prepare('INSERT INTO compra_items
            (compra_id, producto_id, cantidad_kilos, cantidad_piezas, cantidad_cajas, precio_unitario, subtotal)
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
                +1);
        }
        $pdo->commit();
    } catch (Throwable $e) { $pdo->rollBack(); throw $e; }

    $st = $pdo->prepare('SELECT * FROM compras WHERE id = :id'); $st->execute([':id' => $id]);
    $c = $st->fetch(); $c['items'] = load_compra_items($pdo, $id); $c['total'] = (float) $c['total'];

    log_ejecucion($pdo, 'Compra creada', "Folio {$c['folio']} — {$c['proveedor_nombre']} — \${$c['total']} ({$c['metodo_pago']}) por {$u['name']}");
    json_response($c);
}

if ($method === 'POST' && preg_match('#^([^/]+)/cancel$#', $sub, $m)) {
    $u = require_role(['admin', 'almacenista']);
    $cid = $m[1];
    $st = $pdo->prepare('SELECT * FROM compras WHERE id = :id'); $st->execute([':id' => $cid]);
    $c = $st->fetch();
    if (!$c) fail(404, 'Compra no encontrada', [
        'codigo' => 'ERR-COMP-004', 'nombre' => 'Compra no existe al cancelar',
        'fix' => 'Verificar el folio o UUID de la compra']);
    if ($c['status'] === 'cancelada') fail(400, 'Ya está cancelada', [
        'codigo' => 'ERR-COMP-005', 'nombre' => 'Compra ya fue cancelada',
        'fix' => 'No se puede cancelar una compra que ya está cancelada']);

    $b = request_body();
    try {
        $pdo->beginTransaction();
        foreach (load_compra_items($pdo, $cid) as $it) {
            adjust_stock($pdo, $it['producto_id'], $it['cantidad_kilos'], $it['cantidad_piezas'], $it['cantidad_cajas'], -1);
        }
        $pdo->prepare('UPDATE compras SET status = \'cancelada\', cancelled_at = :t, cancelled_by = :u, motivo_cancelacion = :m WHERE id = :id')
            ->execute([':t' => now_iso(), ':u' => $u['id'], ':m' => (string) ($b['motivo'] ?? ''), ':id' => $cid]);
        $pdo->commit();
    } catch (Throwable $e) { $pdo->rollBack(); throw $e; }

    log_ejecucion($pdo, 'Compra cancelada', "Folio {$c['folio']} cancelada por {$u['name']}. Motivo: " . ($b['motivo'] ?? ''));
    json_response(['ok' => true]);
}

fail(404, 'Compras endpoint no encontrado', [
    'codigo' => 'ERR-RUTA-009', 'nombre' => 'Ruta compras inválida',
    'fix' => 'Verificar método HTTP (GET listar, POST crear, POST {id}/cancel)']);

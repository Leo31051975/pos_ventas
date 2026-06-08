<?php
// ============================================================
// /api/clientes/*
// ============================================================
declare(strict_types=1);

$pdo = db();

if ($method === 'GET' && $sub === '') {
    current_user();
    $rows = $pdo->query('SELECT * FROM clientes ORDER BY nombre ASC')->fetchAll();
    json_response($rows);
}

if ($method === 'POST' && $sub === '') {
    $u = current_user();
    $b = request_body();
    $id = uuidv4();
    $pdo->prepare('INSERT INTO clientes (id, nombre, rfc, email, telefono, direccion, created_at)
                   VALUES (:id, :n, :r, :e, :t, :d, :c)')->execute([
        ':id' => $id,
        ':n'  => (string) require_field($b, 'nombre'),
        ':r'  => (string) ($b['rfc'] ?? ''),
        ':e'  => (string) ($b['email'] ?? ''),
        ':t'  => (string) ($b['telefono'] ?? ''),
        ':d'  => (string) ($b['direccion'] ?? ''),
        ':c'  => now_iso(),
    ]);
    $st = $pdo->prepare('SELECT * FROM clientes WHERE id = :id'); $st->execute([':id' => $id]);

    log_ejecucion($pdo, 'Cliente creado', "{$b['nombre']} por {$u['name']}");
    json_response($st->fetch());
}

if ($method === 'PUT' && $sub !== '') {
    $u = current_user();
    $b = request_body();
    $st = $pdo->prepare('UPDATE clientes SET nombre = :n, rfc = :r, email = :e, telefono = :t, direccion = :d WHERE id = :id');
    $st->execute([
        ':id' => $sub,
        ':n'  => (string) require_field($b, 'nombre'),
        ':r'  => (string) ($b['rfc'] ?? ''),
        ':e'  => (string) ($b['email'] ?? ''),
        ':t'  => (string) ($b['telefono'] ?? ''),
        ':d'  => (string) ($b['direccion'] ?? ''),
    ]);
    if ($st->rowCount() === 0) fail(404, 'Cliente no encontrado', [
        'codigo' => 'ERR-CLIE-001', 'nombre' => 'Cliente no existe al actualizar',
        'fix' => 'Verificar el UUID del cliente antes de actualizar']);

    log_ejecucion($pdo, 'Cliente actualizado', "ID {$sub} — {$b['nombre']} por {$u['name']}");
    json_response(['ok' => true]);
}

if ($method === 'DELETE' && $sub !== '') {
    $u = require_role(['admin', 'vendedor']);
    $st = $pdo->prepare('DELETE FROM clientes WHERE id = :id');
    $st->execute([':id' => $sub]);
    if ($st->rowCount() === 0) fail(404, 'Cliente no encontrado', [
        'codigo' => 'ERR-CLIE-002', 'nombre' => 'Cliente no existe al eliminar',
        'fix' => 'Verificar el UUID del cliente antes de eliminar']);

    log_ejecucion($pdo, 'Cliente eliminado', "ID {$sub} por {$u['name']}");
    json_response(['ok' => true]);
}

fail(404, 'Clientes endpoint no encontrado', [
    'codigo' => 'ERR-RUTA-012', 'nombre' => 'Ruta clientes inválida',
    'fix' => 'Verificar el método HTTP y la URL del endpoint']);

<?php
// ============================================================
// /api/proveedores/*
// ============================================================
declare(strict_types=1);

$pdo = db();

if ($method === 'GET' && $sub === '') {
    current_user();
    $rows = $pdo->query('SELECT * FROM proveedores ORDER BY nombre ASC')->fetchAll();
    json_response(array_map('serialize_proveedor', $rows));
}

function pv_params(array $b, string $id): array {
    $bc = $b['barcode_config'] ?? [];
    return [
        ':id'   => $id,
        ':n'    => (string) require_field($b, 'nombre'),
        ':r'    => (string) ($b['rfc'] ?? ''),
        ':e'    => (string) ($b['email'] ?? ''),
        ':t'    => (string) ($b['telefono'] ?? ''),
        ':d'    => (string) ($b['direccion'] ?? ''),
        ':be'   => !empty($bc['enabled']) ? 1 : 0,
        ':bcs'  => (int) ($bc['code_start']  ?? 2),
        ':bcl'  => (int) ($bc['code_length'] ?? 4),
        ':bks'  => (int) ($bc['kg_start']    ?? 12),
        ':bkl'  => (int) ($bc['kg_length']   ?? 2),
        ':bgs'  => (int) ($bc['gr_start']    ?? 15),
        ':bgl'  => (int) ($bc['gr_length']   ?? 2),
        ':bvs'  => (int) ($bc['ver_start']  ?? 19),
        ':bvl'  => (int) ($bc['ver_length'] ?? 2),
        ':bvv'  => (string) ($bc['ver_value'] ?? ''),
        ':bpzs' => (int) ($bc['pz_start'] ?? 0),
        ':bpzl' => (int) ($bc['pz_length'] ?? 0),
        ':bpvs' => (int) ($bc['pv_start'] ?? 0),
        ':bpvl' => (int) ($bc['pv_length'] ?? 0),
    ];
}

if ($method === 'POST' && $sub === '') {
    $u = require_role(['admin', 'almacenista']);
    $b = request_body();
    $id = uuidv4();
    $st = $pdo->prepare('INSERT INTO proveedores
        (id, nombre, rfc, email, telefono, direccion,
         bc_enabled, bc_code_start, bc_code_length, bc_kg_start, bc_kg_length,
         bc_gr_start, bc_gr_length, bc_ver_start, bc_ver_length,
         bc_ver_value, bc_pz_start, bc_pz_length, bc_pv_start, bc_pv_length, created_at)
        VALUES (:id, :n, :r, :e, :t, :d, :be, :bcs, :bcl, :bks, :bkl, :bgs, :bgl, :bvs, :bvl,
         :bvv, :bpzs, :bpzl, :bpvs, :bpvl, :c)');
    $p = pv_params($b, $id); $p[':c'] = now_iso();
    $st->execute($p);
    $row = $pdo->prepare('SELECT * FROM proveedores WHERE id = :id'); $row->execute([':id' => $id]);

    log_ejecucion($pdo, 'Proveedor creado', "{$b['nombre']} por {$u['name']}");
    json_response(serialize_proveedor($row->fetch()));
}

if ($method === 'PUT' && $sub !== '') {
    $u = require_role(['admin', 'almacenista']);
    $b = request_body();
    $st = $pdo->prepare('UPDATE proveedores SET
          nombre = :n, rfc = :r, email = :e, telefono = :t, direccion = :d,
          bc_enabled = :be, bc_code_start = :bcs, bc_code_length = :bcl,
          bc_kg_start = :bks, bc_kg_length = :bkl,
          bc_gr_start = :bgs, bc_gr_length = :bgl,
          bc_ver_start = :bvs, bc_ver_length = :bvl,
          bc_ver_value = :bvv, bc_pz_start = :bpzs, bc_pz_length = :bpzl,
          bc_pv_start = :bpvs, bc_pv_length = :bpvl
        WHERE id = :id');
    $st->execute(pv_params($b, $sub));
    if ($st->rowCount() === 0) fail(404, 'Proveedor no encontrado', [
        'codigo' => 'ERR-PROV-001', 'nombre' => 'Proveedor no existe al actualizar',
        'fix' => 'Verificar el UUID del proveedor antes de actualizar']);

    log_ejecucion($pdo, 'Proveedor actualizado', "ID {$sub} — {$b['nombre']} por {$u['name']}");
    json_response(['ok' => true]);
}

if ($method === 'DELETE' && $sub !== '') {
    $u = require_role(['admin']);
    $st = $pdo->prepare('DELETE FROM proveedores WHERE id = :id');
    $st->execute([':id' => $sub]);
    if ($st->rowCount() === 0) fail(404, 'Proveedor no encontrado', [
        'codigo' => 'ERR-PROV-002', 'nombre' => 'Proveedor no existe al eliminar',
        'fix' => 'Verificar el UUID del proveedor antes de eliminar']);

    log_ejecucion($pdo, 'Proveedor eliminado', "ID {$sub} por {$u['name']}");
    json_response(['ok' => true]);
}

fail(404, 'Proveedores endpoint no encontrado', [
    'codigo' => 'ERR-RUTA-011', 'nombre' => 'Ruta proveedores inválida',
    'fix' => 'Verificar el método HTTP y la URL del endpoint']);

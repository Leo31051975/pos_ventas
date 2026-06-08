<?php
// ============================================================
// /api/log_errores/* (admin only)
// ============================================================
declare(strict_types=1);

$pdo = db();

if ($method === 'GET' && $sub === '') {
    require_role(['admin']);
    $rows = $pdo->query('SELECT * FROM log_errores ORDER BY created_at DESC LIMIT 500')->fetchAll();
    json_response($rows);
}

if ($method === 'GET' && $sub !== '') {
    require_role(['admin']);
    $st = $pdo->prepare('SELECT * FROM log_errores WHERE id = :id');
    $st->execute([':id' => $sub]);
    $r = $st->fetch();
    if (!$r) fail(404, 'Log no encontrado', [
        'codigo' => 'ERR-LOG-001', 'nombre' => 'Error log no existe',
        'fix' => 'Verificar el UUID del registro de error']);
    json_response($r);
}

if ($method === 'POST' && $sub === '') {
    try { current_user(); } catch (Throwable) { /* allow anonymous error reporting */ }
    $b = request_body();
    log_error(db(),
        $b['nombre'] ?? 'Error frontend',
        $b['descripcion'] ?? '',
        $b['estatus'] ?? 'ACTIVO',
        'FRONTEND',
        $b['codigo_error'] ?? '',
        $b['forma_correccion'] ?? ''
    );
    json_response(['ok' => true]);
}

if ($method === 'PUT' && $sub !== '') {
    require_role(['admin']);
    $b = request_body();
    $estatus = $b['estatus'] ?? '';
    if (!in_array($estatus, ['ACTIVO', 'SOLUCIONADO', 'CANCELADO'], true)) fail(400, 'Estatus inválido', [
        'codigo' => 'ERR-LOG-002', 'nombre' => 'Estatus de log inválido',
        'fix' => 'Usar ACTIVO, SOLUCIONADO o CANCELADO']);
    $st = $pdo->prepare('UPDATE log_errores SET estatus = :e WHERE id = :id');
    $st->execute([':e' => $estatus, ':id' => $sub]);
    if ($st->rowCount() === 0) fail(404, 'Log no encontrado', [
        'codigo' => 'ERR-LOG-001', 'nombre' => 'Error log no existe',
        'fix' => 'Verificar el UUID del registro de error']);

    log_ejecucion($pdo, 'Log error actualizado', "ID {$sub} → estatus {$estatus}");
    json_response(['ok' => true]);
}

fail(404, 'Log_errores endpoint no encontrado', [
    'codigo' => 'ERR-RUTA-004', 'nombre' => 'Ruta log-errores inválida',
    'fix' => 'Verificar el método HTTP y la URL del endpoint']);

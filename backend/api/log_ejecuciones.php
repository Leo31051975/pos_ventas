<?php
// ============================================================
// /api/log_ejecuciones/* (admin only)
// ============================================================
declare(strict_types=1);

$pdo = db();

if ($method === 'GET' && $sub === '') {
    require_role(['admin']);
    $rows = $pdo->query('SELECT * FROM log_ejecuciones ORDER BY created_at DESC LIMIT 500')->fetchAll();
    json_response($rows);
}

if ($method === 'GET' && $sub !== '') {
    require_role(['admin']);
    $st = $pdo->prepare('SELECT * FROM log_ejecuciones WHERE id = :id');
    $st->execute([':id' => $sub]);
    $r = $st->fetch();
    if (!$r) fail(404, 'Log no encontrado', [
        'codigo' => 'ERR-EJEC-001', 'nombre' => 'Ejecución log no existe',
        'fix' => 'Verificar el UUID del registro de ejecución']);
    json_response($r);
}

fail(404, 'Log_ejecuciones endpoint no encontrado', [
    'codigo' => 'ERR-RUTA-010', 'nombre' => 'Ruta log-ejecuciones inválida',
    'fix' => 'Verificar el método HTTP y la URL del endpoint']);

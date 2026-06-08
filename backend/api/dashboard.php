<?php
// ============================================================
// /api/dashboard/*
// ============================================================
declare(strict_types=1);

$pdo = db();

if ($method === 'GET' && $sub === 'stats') {
    current_user();
    $today = (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d');

    $st = $pdo->prepare(
        'SELECT COALESCE(SUM(total),0) AS total, COUNT(*) AS cnt FROM ventas
         WHERE status = \'completada\' AND DATE(created_at) = :d'
    ); $st->execute([':d' => $today]); $v = $st->fetch();

    $st = $pdo->prepare(
        'SELECT COALESCE(SUM(total),0) AS total, COUNT(*) AS cnt FROM compras
         WHERE status = \'completada\' AND DATE(created_at) = :d'
    ); $st->execute([':d' => $today]); $c = $st->fetch();

    json_response([
        'ventas_hoy_total'  => (float) $v['total'],
        'ventas_hoy_count'  => (int) $v['cnt'],
        'compras_hoy_total' => (float) $c['total'],
        'compras_hoy_count' => (int) $c['cnt'],
        'productos_count'   => (int) $pdo->query('SELECT COUNT(*) FROM productos')->fetchColumn(),
        'clientes_count'    => (int) $pdo->query('SELECT COUNT(*) FROM clientes')->fetchColumn(),
        'proveedores_count' => (int) $pdo->query('SELECT COUNT(*) FROM proveedores')->fetchColumn(),
    ]);
}

fail(404, 'Dashboard endpoint no encontrado', [
    'codigo' => 'ERR-RUTA-006', 'nombre' => 'Ruta dashboard inválida',
    'fix' => 'Usar GET /api/dashboard/stats']);

<?php
// ============================================================
// VentasPOS — lib/helpers.php
// JSON I/O, responses, input validation.
// ============================================================

declare(strict_types=1);

function request_body(): array {
    static $body = null;
    if ($body !== null) return $body;
    $raw = file_get_contents('php://input') ?: '';
    if ($raw === '') return $body = [];
    $decoded = json_decode($raw, true);
    return $body = is_array($decoded) ? $decoded : [];
}

function json_response($data, int $status = 200): void {
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(int $status, string $detail, array $ctx = []): void {
    if ($status >= 400) {
        try {
            log_error(db(),
                $ctx['nombre'] ?? "HTTP {$status}",
                $detail,
                'ACTIVO',
                $ctx['identificacion'] ?? 'API',
                $ctx['codigo'] ?? '',
                $ctx['fix'] ?? ''
            );
        } catch (Throwable) {
            // DB not available — skip logging
        }
    }
    json_response(['detail' => $detail], $status);
}

function require_field(array $body, string $key): mixed {
    if (!array_key_exists($key, $body) || $body[$key] === '' || $body[$key] === null) {
        fail(400, "Campo requerido: $key", [
            'codigo' => 'ERR-VAL-001', 'nombre' => 'Campo requerido faltante',
            'fix' => "El campo '{$key}' es obligatorio. Verificar el body de la solicitud"
        ]);
    }
    return $body[$key];
}

function public_user(array $u): array {
    return [
        'id'            => $u['id'],
        'email'         => $u['email'],
        'name'          => $u['name'],
        'role'          => $u['role'],
        'auth_provider' => $u['auth_provider'] ?? 'password',
    ];
}

function serialize_proveedor(array $row): array {
    return [
        'id'        => $row['id'],
        'nombre'    => $row['nombre'],
        'rfc'       => $row['rfc'],
        'email'     => $row['email'],
        'telefono'  => $row['telefono'],
        'direccion' => $row['direccion'],
        'created_at'=> $row['created_at'],
        'barcode_config' => [
            'enabled'      => (bool) $row['bc_enabled'],
            'code_start'   => (int) $row['bc_code_start'],
            'code_length'  => (int) $row['bc_code_length'],
            'kg_start'     => (int) $row['bc_kg_start'],
            'kg_length'    => (int) $row['bc_kg_length'],
            'gr_start'     => (int) $row['bc_gr_start'],
            'gr_length'    => (int) $row['bc_gr_length'],
            'ver_start'    => (int) $row['bc_ver_start'],
            'ver_length'   => (int) $row['bc_ver_length'],
            'ver_value'    => $row['bc_ver_value'],
            'pz_start'     => (int) $row['bc_pz_start'],
            'pz_length'    => (int) $row['bc_pz_length'],
            'pv_start'     => (int) $row['bc_pv_start'],
            'pv_length'    => (int) $row['bc_pv_length'],
        ],
    ];
}

function load_venta_items(PDO $pdo, string $venta_id): array {
    $st = $pdo->prepare('SELECT producto_id, cantidad_kilos, cantidad_piezas, cantidad_cajas, precio_unitario, subtotal
                         FROM venta_items WHERE venta_id = :v');
    $st->execute([':v' => $venta_id]);
    return array_map(function ($it) {
        return [
            'producto_id'     => $it['producto_id'],
            'cantidad_kilos'  => (float) $it['cantidad_kilos'],
            'cantidad_piezas' => (float) $it['cantidad_piezas'],
            'cantidad_cajas'  => (float) $it['cantidad_cajas'],
            'precio_unitario' => (float) $it['precio_unitario'],
            'subtotal'        => (float) $it['subtotal'],
        ];
    }, $st->fetchAll());
}

function load_compra_items(PDO $pdo, string $compra_id): array {
    $st = $pdo->prepare('SELECT producto_id, cantidad_kilos, cantidad_piezas, cantidad_cajas, precio_unitario, subtotal
                         FROM compra_items WHERE compra_id = :v');
    $st->execute([':v' => $compra_id]);
    return array_map(function ($it) {
        return [
            'producto_id'     => $it['producto_id'],
            'cantidad_kilos'  => (float) $it['cantidad_kilos'],
            'cantidad_piezas' => (float) $it['cantidad_piezas'],
            'cantidad_cajas'  => (float) $it['cantidad_cajas'],
            'precio_unitario' => (float) $it['precio_unitario'],
            'subtotal'        => (float) $it['subtotal'],
        ];
    }, $st->fetchAll());
}

function adjust_stock(PDO $pdo, string $producto_id, float $kilos, float $piezas, float $cajas, int $sign): void {
    if ($kilos == 0.0 && $piezas == 0.0 && $cajas == 0.0) return;
    $pdo->prepare(
        'UPDATE productos
           SET stock_kilos  = stock_kilos  + :k,
               stock_piezas = stock_piezas + :p,
               stock_cajas  = stock_cajas  + :c
         WHERE id = :id'
    )->execute([
        ':k'  => $sign * $kilos,
        ':p'  => $sign * $piezas,
        ':c'  => $sign * $cajas,
        ':id' => $producto_id,
    ]);
}

function next_folio(PDO $pdo, string $table, string $prefix): string {
    // Called inside a transaction → row count is stable enough with SERIALIZABLE or by locking.
    $n = (int) $pdo->query("SELECT COUNT(*) FROM {$table}")->fetchColumn();
    return sprintf('%s-%06d', $prefix, $n + 1);
}

// ============================================================
// LOG HELPERS
// ============================================================

function log_error(PDO $pdo, string $nombre, string $descripcion, string $estatus = 'ACTIVO',
                   string $identificacion = 'API', string $codigo_error = '', string $forma_correccion = ''): void {
    try {
        $id = uuidv4();
        $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $pdo->prepare('INSERT INTO log_errores
            (id, identificacion, codigo_error, nombre_error, descripcion, forma_correccion, estatus, fecha, hora, created_at)
            VALUES (:id, :iden, :cod, :n, :d, :fix, :e, :f, :h, :t)')->execute([
            ':id'   => $id,
            ':iden' => $identificacion,
            ':cod'  => $codigo_error,
            ':n'    => $nombre,
            ':d'    => $descripcion,
            ':fix'  => $forma_correccion,
            ':e'    => $estatus,
            ':f'    => $now->format('Y-m-d'),
            ':h'    => $now->format('H:i:s'),
            ':t'    => $now->format('Y-m-d H:i:s.u'),
        ]);
    } catch (Throwable $e) {
        error_log('[LogError] Failed to insert: ' . $e->getMessage());
    }
}

function log_ejecucion(PDO $pdo, string $nombre, string $descripcion): void {
    try {
        $id = uuidv4();
        $now = new DateTimeImmutable('now', new DateTimeZone('UTC'));
        $pdo->prepare('INSERT INTO log_ejecuciones (id, nombre_actividad, descripcion, fecha, hora, created_at)
                       VALUES (:id, :n, :d, :f, :h, :t)')->execute([
            ':id' => $id,
            ':n'  => $nombre,
            ':d'  => $descripcion,
            ':f'  => $now->format('Y-m-d'),
            ':h'  => $now->format('H:i:s'),
            ':t'  => $now->format('Y-m-d H:i:s.u'),
        ]);
    } catch (Throwable $e) {
        error_log('[LogEjecucion] Failed to insert: ' . $e->getMessage());
    }
}

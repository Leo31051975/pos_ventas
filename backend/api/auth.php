<?php
// ============================================================
// /api/auth/*
// ============================================================
declare(strict_types=1);

$pdo = db();

if ($method === 'POST' && $sub === 'register') {
    $b = request_body();
    $email = strtolower(trim((string) require_field($b, 'email')));
    $password = (string) require_field($b, 'password');
    $name = (string) require_field($b, 'name');
    $role = in_array($b['role'] ?? 'vendedor', ['admin', 'vendedor', 'almacenista'], true) ? $b['role'] : 'vendedor';

    $exists = $pdo->prepare('SELECT 1 FROM users WHERE email = :e');
    $exists->execute([':e' => $email]);
    if ($exists->fetchColumn()) fail(400, 'El email ya está registrado', [
        'codigo' => 'ERR-AUTH-005', 'nombre' => 'Email duplicado en registro',
        'fix' => 'Usar un email diferente o iniciar sesión si ya tienes cuenta']);


    $id = uuidv4();
    $pdo->prepare('INSERT INTO users (id, email, name, role, password_hash, auth_provider, created_at)
                   VALUES (:id, :e, :n, :r, :h, :p, :t)')->execute([
        ':id' => $id, ':e' => $email, ':n' => $name, ':r' => $role,
        ':h' => password_hash($password, PASSWORD_BCRYPT), ':p' => 'password', ':t' => now_iso(),
    ]);

    set_auth_cookies(create_access_token($id, $email, $role), create_refresh_token($id));

    log_ejecucion($pdo, 'Usuario registrado', "{$name} ({$email}, rol: {$role})");
    json_response(['id' => $id, 'email' => $email, 'name' => $name, 'role' => $role, 'auth_provider' => 'password']);
}

if ($method === 'POST' && $sub === 'login') {
    $b = request_body();
    $email = strtolower(trim((string) require_field($b, 'email')));
    $password = (string) require_field($b, 'password');
    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    $ident = 'rate:' . md5("$ip:$email");

    // Brute-force lockout
    $st = $pdo->prepare('SELECT count, last_attempt FROM login_attempts WHERE identifier = :i');
    $st->execute([':i' => $ident]);
    $row = $st->fetch();
    if ($row && (int) $row['count'] >= 5) {
        $last = new DateTimeImmutable($row['last_attempt'], new DateTimeZone('UTC'));
        $diff = (new DateTimeImmutable('now', new DateTimeZone('UTC')))->getTimestamp() - $last->getTimestamp();
        if ($diff < 900) fail(429, 'Demasiados intentos. Intenta en 15 minutos.', [
            'codigo' => 'ERR-AUTH-006', 'nombre' => 'Bloqueo por fuerza bruta',
            'fix' => 'Esperar 15 minutos antes de intentar de nuevo o contactar al admin']);

        $pdo->prepare('DELETE FROM login_attempts WHERE identifier = :i')->execute([':i' => $ident]);
    }

    $st = $pdo->prepare('SELECT * FROM users WHERE email = :e');
    $st->execute([':e' => $email]);
    $u = $st->fetch();

    $valid = false;
    if ($u && !empty($u['password_hash'])) {
        try {
            $valid = password_verify($password, $u['password_hash']);
        } catch (Throwable $e) {
            $valid = false;
        }
    }

    if (!$valid) {
        try {
            $now_ts = now_iso();
            $pdo->prepare(
                'INSERT INTO login_attempts (identifier, count, last_attempt) VALUES (:i, 1, :t1)
                 ON DUPLICATE KEY UPDATE count = count + 1, last_attempt = :t2'
            )->execute([':i' => $ident, ':t1' => $now_ts, ':t2' => $now_ts]);
        } catch (Throwable $e) {
            error_log('[Auth] login_attempts failed: ' . $e->getMessage());
        }
        fail(401, 'Email o contraseña incorrectos', [
            'codigo' => 'ERR-AUTH-001', 'nombre' => 'Credenciales inválidas',
            'fix' => 'Verificar email y contraseña. Si olvidaste la contraseña, contacta al administrador']);
    }

    $pdo->prepare('DELETE FROM login_attempts WHERE identifier = :i')->execute([':i' => $ident]);
    set_auth_cookies(create_access_token($u['id'], $u['email'], $u['role']), create_refresh_token($u['id']));

    log_ejecucion($pdo, 'Inicio de sesión', "{$u['name']} ({$u['email']})");
    json_response(public_user($u));
}

if ($method === 'POST' && $sub === 'logout') {
    clear_auth_cookies();
    json_response(['ok' => true]);
}

if ($method === 'GET' && $sub === 'me') {
    $u = current_user();
    json_response(public_user($u));
}

if ($method === 'POST' && $sub === 'refresh') {
    $rt = $_COOKIE['refresh_token'] ?? null;
    if (!$rt) fail(401, 'No refresh token', [
        'codigo' => 'ERR-AUTH-008', 'nombre' => 'Refresh token ausente',
        'fix' => 'Iniciar sesión nuevamente para obtener un nuevo refresh token']);
    $p = jwt_decode($rt, cfg()['jwt_secret']);
    if (!$p || ($p['type'] ?? '') !== 'refresh') fail(401, 'Token inválido', [
        'codigo' => 'ERR-AUTH-007', 'nombre' => 'Refresh token inválido o expirado',
        'fix' => 'Iniciar sesión nuevamente para generar un token nuevo']);
    $st = $pdo->prepare('SELECT * FROM users WHERE id = :id');
    $st->execute([':id' => $p['sub']]);
    $u = $st->fetch();
    if (!$u) fail(401, 'Usuario no encontrado', [
        'codigo' => 'ERR-AUTH-009', 'nombre' => 'Usuario asociado al refresh no existe',
        'fix' => 'El usuario fue eliminado. Registrar nueva cuenta o contactar al admin']);
    setcookie('access_token', create_access_token($u['id'], $u['email'], $u['role']), [
        'expires' => time() + cfg()['access_token_minutes'] * 60,
        'path' => '/', 'secure' => (bool) cfg()['cookie_secure'], 'httponly' => true, 'samesite' => cfg()['cookie_samesite'],
    ]);
    json_response(['ok' => true]);
}

fail(404, 'Auth endpoint no encontrado', [
    'codigo' => 'ERR-RUTA-014', 'nombre' => 'Ruta auth inválida',
    'fix' => 'Usar POST /api/auth/register, POST /api/auth/login, POST /api/auth/logout, GET /api/auth/me, POST /api/auth/refresh']);

<?php
// ============================================================
// /api/users/* (admin only)
// ============================================================
declare(strict_types=1);

$pdo = db();

if ($method === 'GET' && $sub === '') {
    require_role(['admin']);
    $rows = $pdo->query('SELECT id, email, name, role, auth_provider, created_at FROM users ORDER BY created_at DESC')->fetchAll();
    json_response($rows);
}

if ($method === 'POST' && $sub === '') {
    $u = require_role(['admin']);
    $b = request_body();
    $email = strtolower(trim((string) require_field($b, 'email')));
    $password = (string) require_field($b, 'password');
    $name = (string) require_field($b, 'name');
    $role = in_array($b['role'] ?? '', ['admin', 'vendedor', 'almacenista'], true) ? $b['role'] : 'vendedor';

    $st = $pdo->prepare('SELECT 1 FROM users WHERE email = :e');
    $st->execute([':e' => $email]);
    if ($st->fetchColumn()) fail(400, 'El email ya existe', [
        'codigo' => 'ERR-USER-001', 'nombre' => 'Email de usuario duplicado',
        'fix' => 'Usar un email diferente. Cada usuario debe tener un email único']);

    $id = uuidv4();
    $pdo->prepare('INSERT INTO users (id, email, name, role, password_hash, auth_provider, created_at)
                   VALUES (:id, :e, :n, :r, :h, :p, :t)')->execute([
        ':id' => $id, ':e' => $email, ':n' => $name, ':r' => $role,
        ':h' => password_hash($password, PASSWORD_BCRYPT), ':p' => 'password', ':t' => now_iso(),
    ]);

    log_ejecucion($pdo, 'Usuario creado', "{$name} ({$email}, rol: {$role}) por {$u['name']}");
    json_response(['id' => $id, 'email' => $email, 'name' => $name, 'role' => $role, 'auth_provider' => 'password']);
}

if ($method === 'PUT' && $sub !== '') {
    $u = require_role(['admin']);
    $id = $sub;
    $b = request_body();
    $fields = []; $params = [':id' => $id];
    if (isset($b['name']))     { $fields[] = 'name = :n';  $params[':n'] = $b['name']; }
    if (isset($b['role']) && in_array($b['role'], ['admin', 'vendedor', 'almacenista'], true)) {
        $fields[] = 'role = :r'; $params[':r'] = $b['role'];
    }
    if (!empty($b['password'])) { $fields[] = 'password_hash = :h'; $params[':h'] = password_hash($b['password'], PASSWORD_BCRYPT); }
    if (!$fields) json_response(['ok' => true]);
    $sql = 'UPDATE users SET ' . implode(', ', $fields) . ' WHERE id = :id';
    $st = $pdo->prepare($sql); $st->execute($params);
    if ($st->rowCount() === 0) fail(404, 'Usuario no encontrado', [
        'codigo' => 'ERR-USER-002', 'nombre' => 'Usuario no existe al actualizar',
        'fix' => 'Verificar el UUID del usuario']);

    log_ejecucion($pdo, 'Usuario actualizado', "ID {$id} por {$u['name']} — cambios: " . implode(', ', $fields));
    json_response(['ok' => true]);
}

if ($method === 'DELETE' && $sub !== '') {
    $current = require_role(['admin']);
    if ($sub === $current['id']) fail(400, 'No puedes eliminar tu propia cuenta', [
        'codigo' => 'ERR-USER-003', 'nombre' => 'Auto-eliminación de cuenta',
        'fix' => 'Solicitar a otro administrador que elimine tu cuenta']);
    $st = $pdo->prepare('DELETE FROM users WHERE id = :id');
    $st->execute([':id' => $sub]);
    if ($st->rowCount() === 0) fail(404, 'Usuario no encontrado', [
        'codigo' => 'ERR-USER-004', 'nombre' => 'Usuario no existe al eliminar',
        'fix' => 'Verificar el UUID del usuario antes de eliminar']);

    log_ejecucion($pdo, 'Usuario eliminado', "ID {$sub} por {$current['name']}");
    json_response(['ok' => true]);
}

fail(404, 'Users endpoint no encontrado', [
    'codigo' => 'ERR-RUTA-003', 'nombre' => 'Ruta users inválida',
    'fix' => 'Verificar el método HTTP y la URL del endpoint']);

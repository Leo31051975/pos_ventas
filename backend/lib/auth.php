<?php
// ============================================================
// VentasPOS — lib/auth.php
// Token extraction + role guard.
// ============================================================

declare(strict_types=1);

function current_user(): array {
    static $cached = null;
    if ($cached !== null) return $cached;

    $token = $_COOKIE['access_token'] ?? null;
    if (!$token) {
        $hdr = $_SERVER['HTTP_AUTHORIZATION'] ?? '';
        if (str_starts_with($hdr, 'Bearer ')) $token = substr($hdr, 7);
    }
    if (!$token) fail(401, 'No autenticado', [
        'codigo' => 'ERR-AUTH-010', 'nombre' => 'Token de acceso ausente',
        'fix' => 'Iniciar sesión para obtener un token de acceso']);

    $payload = jwt_decode($token, cfg()['jwt_secret']);
    if (!$payload || ($payload['type'] ?? '') !== 'access') fail(401, 'Token inválido', [
        'codigo' => 'ERR-AUTH-011', 'nombre' => 'Token de acceso inválido o expirado',
        'fix' => 'Iniciar sesión nuevamente para obtener un token nuevo']);

    $st = db()->prepare('SELECT * FROM users WHERE id = :id');
    $st->execute([':id' => $payload['sub']]);
    $user = $st->fetch();
    if (!$user) fail(401, 'Usuario no encontrado', [
        'codigo' => 'ERR-AUTH-012', 'nombre' => 'Usuario del token no existe',
        'fix' => 'El usuario fue eliminado. Contactar al administrador']);

    return $cached = $user;
}

function require_role(array $roles): array {
    $u = current_user();
    if (!in_array($u['role'], $roles, true)) fail(403, 'Permiso denegado', [
        'codigo' => 'ERR-AUTH-013', 'nombre' => 'Rol sin permiso',
        'fix' => "Tu rol '{$u['role']}' no tiene acceso. Contactar al administrador si necesitas permisos"]);
    return $u;
}

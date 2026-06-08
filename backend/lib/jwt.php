<?php
// ============================================================
// VentasPOS — lib/jwt.php
// Vanilla HS256 JWT encode / decode. No external deps.
// ============================================================

declare(strict_types=1);

function b64url_encode(string $s): string {
    return rtrim(strtr(base64_encode($s), '+/', '-_'), '=');
}
function b64url_decode(string $s): string {
    $pad = 4 - (strlen($s) % 4);
    if ($pad < 4) $s .= str_repeat('=', $pad);
    return base64_decode(strtr($s, '-_', '+/')) ?: '';
}

function jwt_encode(array $payload, string $secret): string {
    $header  = b64url_encode(json_encode(['alg' => 'HS256', 'typ' => 'JWT']));
    $body    = b64url_encode(json_encode($payload));
    $sig     = b64url_encode(hash_hmac('sha256', "$header.$body", $secret, true));
    return "$header.$body.$sig";
}

function jwt_decode(string $token, string $secret): ?array {
    $parts = explode('.', $token);
    if (count($parts) !== 3) return null;
    [$h, $b, $s] = $parts;
    $expected = b64url_encode(hash_hmac('sha256', "$h.$b", $secret, true));
    if (!hash_equals($expected, $s)) return null;
    $payload = json_decode(b64url_decode($b), true);
    if (!is_array($payload)) return null;
    if (isset($payload['exp']) && time() >= (int) $payload['exp']) return null;
    return $payload;
}

function create_access_token(string $user_id, string $email, string $role): string {
    $minutes = (int) cfg()['access_token_minutes'];
    return jwt_encode([
        'sub'   => $user_id,
        'email' => $email,
        'role'  => $role,
        'type'  => 'access',
        'iat'   => time(),
        'exp'   => time() + $minutes * 60,
    ], cfg()['jwt_secret']);
}

function create_refresh_token(string $user_id): string {
    $days = (int) cfg()['refresh_token_days'];
    return jwt_encode([
        'sub'  => $user_id,
        'type' => 'refresh',
        'iat'  => time(),
        'exp'  => time() + $days * 86400,
    ], cfg()['jwt_secret']);
}

function set_auth_cookies(string $access, string $refresh): void {
    $c = cfg();
    $accessOpts = [
        'expires'  => time() + $c['access_token_minutes'] * 60,
        'path'     => '/',
        'secure'   => (bool) $c['cookie_secure'],
        'httponly' => true,
        'samesite' => $c['cookie_samesite'],
    ];
    setcookie('access_token', $access, $accessOpts);
    $refreshOpts = $accessOpts;
    $refreshOpts['expires'] = time() + $c['refresh_token_days'] * 86400;
    setcookie('refresh_token', $refresh, $refreshOpts);
}

function clear_auth_cookies(): void {
    $c = cfg();
    $opts = ['expires' => time() - 3600, 'path' => '/', 'secure' => (bool) $c['cookie_secure'], 'httponly' => true, 'samesite' => $c['cookie_samesite']];
    setcookie('access_token', '', $opts);
    setcookie('refresh_token', '', $opts);
}

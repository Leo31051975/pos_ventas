<?php
// ============================================================
// VentasPOS — config.example.php
//
// Este archivo lee configuración de VARIABLES DE ENTORNO con
// valores por defecto apropiados para desarrollo LOCAL (localhost).
// En Docker, docker-compose.yml inyecta las env vars correctas.
//
// Uso:
//   cp config.example.php config.php
//   (ajusta password de MySQL si no es vacío)
// ============================================================

function env(string $key, string $default = ''): string {
    $v = getenv($key);
    return ($v === false || $v === '') ? $default : (string) $v;
}

return [
    'db' => [
        'host'     => env('DB_HOST', '127.0.0.1'),
        'port'     => (int) env('DB_PORT', '3306'),
        'database' => env('DB_NAME', 'ventaspos'),
        'user'     => env('DB_USER', 'root'),
        'password' => env('DB_PASSWORD', ''),
        'charset'  => 'utf8mb4',
    ],

    // Secret para firmar JWT (HS256). En PRODUCCIÓN genera con:
    //   openssl rand -hex 64
    'jwt_secret' => env('JWT_SECRET', 'CAMBIAR-EN-PRODUCCION-' . str_repeat('a3f9c7d4', 8)),

    'access_token_minutes' => (int) env('ACCESS_TOKEN_MINUTES', '720'),  // 12 horas
    'refresh_token_days'   => (int) env('REFRESH_TOKEN_DAYS', '7'),

    // Admin por defecto (se crea automáticamente en el primer request)
    'admin_email'    => env('ADMIN_EMAIL', 'admin@ventaspos.com'),
    'admin_password' => env('ADMIN_PASSWORD', 'Admin123!'),

    // URL del frontend (debe coincidir EXACTO para CORS con cookies)
    'frontend_url'   => env('FRONTEND_URL', 'http://localhost:3000'),

    // Cookies:
    //   Local HTTP     → secure=false, samesite=Lax
    //   Producción TLS → secure=true,  samesite=None
    'cookie_secure'   => filter_var(env('COOKIE_SECURE', 'false'), FILTER_VALIDATE_BOOLEAN),
    'cookie_samesite' => env('COOKIE_SAMESITE', 'Lax'),

];

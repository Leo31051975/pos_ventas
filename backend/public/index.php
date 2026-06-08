<?php
// ============================================================
// VentasPOS — public/index.php
// Front controller / API router.
// ============================================================

declare(strict_types=1);

require_once __DIR__ . '/../lib/db.php';
require_once __DIR__ . '/../lib/jwt.php';
require_once __DIR__ . '/../lib/helpers.php';
require_once __DIR__ . '/../lib/auth.php';

// ------------------ CORS ------------------
$origin = cfg()['frontend_url'];
header("Access-Control-Allow-Origin: $origin");
header('Access-Control-Allow-Credentials: true');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization');
header('Vary: Origin');
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(204); exit; }

// ------------------ Routing ------------------
$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH) ?? '/';
$method = $_SERVER['REQUEST_METHOD'];

// Strip /api prefix
if (!str_starts_with($uri, '/api')) fail(404, 'Ruta no encontrada', [
    'codigo' => 'ERR-RUTA-001', 'nombre' => 'Ruta sin prefijo /api',
    'fix' => 'Todas las rutas deben comenzar con /api']);
$path = rtrim(substr($uri, 4), '/');
if ($path === '') $path = '/';

// Quick health
if ($path === '/' && $method === 'GET') json_response(['service' => 'VentasPOS API (PHP)', 'ok' => true]);

// Static segment map → file dispatch
$segments = explode('/', trim($path, '/'));
$group = $segments[0] ?? '';

$routes = [
    'auth'           => __DIR__ . '/../api/auth.php',
    'users'          => __DIR__ . '/../api/users.php',
    'clientes'       => __DIR__ . '/../api/clientes.php',
    'proveedores'    => __DIR__ . '/../api/proveedores.php',
    'productos'      => __DIR__ . '/../api/productos.php',
    'ventas'         => __DIR__ . '/../api/ventas.php',
    'compras'        => __DIR__ . '/../api/compras.php',
    'reportes'       => __DIR__ . '/../api/reportes.php',
    'dashboard'      => __DIR__ . '/../api/dashboard.php',
    'barcode'        => __DIR__ . '/../api/barcode.php',
    'log-errores'    => __DIR__ . '/../api/log_errores.php',
    'log-ejecuciones'=> __DIR__ . '/../api/log_ejecuciones.php',
];

if (!isset($routes[$group])) fail(404, 'Ruta no encontrada', [
    'codigo' => 'ERR-RUTA-002', 'nombre' => 'Grupo de ruta desconocido',
    'fix' => "El segmento '{$group}' no corresponde a ningún endpoint. Revisar la URL"]);

// Sub-path relative to the group (e.g. 'login' or 'abc-123/cancel')
$sub = implode('/', array_slice($segments, 1));

try {
    require $routes[$group];
} catch (PDOException $e) {
    error_log('[VentasPOS PDO] ' . $e->getMessage());
    try { log_error(db(), 'Error de base de datos', $e->getMessage(), 'ACTIVO', 'API', 'ERR-SRV-001', 'Revisar conexión a MariaDB y estado del servicio'); } catch (Throwable) {}
    fail(500, 'Error de base de datos', [
        'codigo' => 'ERR-SRV-001', 'nombre' => 'Error de base de datos',
        'fix' => 'Revisar conexión a MariaDB y estado del servicio']);
} catch (Throwable $e) {
    error_log('[VentasPOS] ' . $e->getMessage());
    try { log_error(db(), 'Error interno del servidor', $e->getMessage(), 'ACTIVO', 'API', 'ERR-SRV-002', 'Revisar logs del backend y stack trace'); } catch (Throwable) {}
    fail(500, 'Error interno', [
        'codigo' => 'ERR-SRV-002', 'nombre' => 'Error interno del servidor',
        'fix' => 'Revisar logs del backend y stack trace']);
}

<?php
// ============================================================
// VentasPOS — lib/db.php
// Singleton PDO connection + first-run seeding.
// ============================================================

declare(strict_types=1);

function cfg(): array {
    static $cfg = null;
    if ($cfg === null) {
        $file = __DIR__ . '/../config.php';
        if (!file_exists($file)) {
            throw new RuntimeException('Falta config.php. Copia config.example.php y ajusta valores.');
        }
        $cfg = require $file;
    }
    return $cfg;
}

function db(): PDO {
    static $pdo = null;
    if ($pdo !== null) return $pdo;
    $c = cfg()['db'];
    $dsn = "mysql:host={$c['host']};port={$c['port']};dbname={$c['database']};charset={$c['charset']}";
    $pdo = new PDO($dsn, $c['user'], $c['password'], [
        PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
    seed_users_if_empty($pdo);
    return $pdo;
}

function uuidv4(): string {
    $data = random_bytes(16);
    $data[6] = chr(ord($data[6]) & 0x0f | 0x40);
    $data[8] = chr(ord($data[8]) & 0x3f | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
}

function now_iso(): string {
    return (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d H:i:s.u');
}

function seed_users_if_empty(PDO $pdo): void {
    $count = (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn();
    if ($count > 0) return;

    $seeds = [
        ['email' => cfg()['admin_email'], 'name' => 'Administrador',     'role' => 'admin',       'pwd' => cfg()['admin_password']],
        ['email' => 'vendedor@ventaspos.com', 'name' => 'Vendedor Demo',     'role' => 'vendedor',    'pwd' => 'Vendedor123!'],
        ['email' => 'almacen@ventaspos.com',  'name' => 'Almacenista Demo', 'role' => 'almacenista','pwd' => 'Almacen123!'],
    ];
    $stmt = $pdo->prepare(
        'INSERT INTO users (id, email, name, role, password_hash, auth_provider, created_at)
         VALUES (:id, :email, :name, :role, :hash, :prov, :ts)'
    );
    foreach ($seeds as $s) {
        $stmt->execute([
            ':id'    => uuidv4(),
            ':email' => strtolower($s['email']),
            ':name'  => $s['name'],
            ':role'  => $s['role'],
            ':hash'  => password_hash($s['pwd'], PASSWORD_BCRYPT),
            ':prov'  => 'password',
            ':ts'    => now_iso(),
        ]);
    }
}

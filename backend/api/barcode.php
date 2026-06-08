<?php
// ============================================================
// /api/barcode/parse — auto-detect supplier via verification digits
// ============================================================
declare(strict_types=1);

$pdo = db();

if ($method === 'POST' && $sub === 'parse') {
    current_user();
    $b = request_body();
    $raw = trim((string) require_field($b, 'barcode'));

    $result = [
        'raw' => $raw, 'matched' => false,
        'producto' => null, 'proveedor' => null,
        'kilos' => 0.0, 'gramos' => 0, 'verificacion' => null,
        'piezas' => 0, 'precio_venta_parseado' => null,
    ];

    // Try to match supplier by verification digits
    $st = $pdo->prepare('SELECT * FROM proveedores WHERE bc_enabled = 1');
    $st->execute();
    $matchedProv = null;

    while ($prov = $st->fetch()) {
        $vs = (int) $prov['bc_ver_start'] - 1;
        $vl = (int) $prov['bc_ver_length'];
        $expected = trim((string) $prov['bc_ver_value']);
        if ($vs >= 0 && $vl > 0 && $expected !== '') {
            $extracted = substr($raw, $vs, $vl);
            if ($extracted === $expected) {
                $matchedProv = $prov;
                break;
            }
        }
    }

    if ($matchedProv) {
        try {
            $cs  = (int) $matchedProv['bc_code_start'] - 1; $cl  = (int) $matchedProv['bc_code_length'];
            $ks  = (int) $matchedProv['bc_kg_start']   - 1; $kl  = (int) $matchedProv['bc_kg_length'];
            $gs  = (int) $matchedProv['bc_gr_start']   - 1; $gl  = (int) $matchedProv['bc_gr_length'];
            $vs  = (int) $matchedProv['bc_ver_start']  - 1; $vl  = (int) $matchedProv['bc_ver_length'];
            $pzs = (int) $matchedProv['bc_pz_start']   - 1; $pzl = (int) $matchedProv['bc_pz_length'];
            $pvs = (int) $matchedProv['bc_pv_start']   - 1; $pvl = (int) $matchedProv['bc_pv_length'];

            $code   = substr($raw, $cs, $cl);
            $kilos  = (int) (substr($raw, $ks, $kl) ?: '0');
            $gramos = (int) (substr($raw, $gs, $gl) ?: '0');
            $ver    = $vl > 0 ? substr($raw, $vs, $vl) : null;
            $piezas = ($pzs >= 0 && $pzl > 0) ? (int) (substr($raw, $pzs, $pzl) ?: '0') : 0;
            $precio = ($pvs >= 0 && $pvl > 0) ? (float) (substr($raw, $pvs, $pvl) ?: '0') : null;

            $stp = $pdo->prepare('SELECT * FROM productos WHERE codigo = :c');
            $stp->execute([':c' => $code]);
            $prod = $stp->fetch();
            if ($prod) {
                $result = [
                    'raw' => $raw, 'matched' => true, 'mode' => 'supplier',
                    'producto' => [
                        'id'               => $prod['id'],
                        'codigo'           => $prod['codigo'],
                        'nombre'           => $prod['nombre'],
                        'precio_venta'     => (float) $prod['precio_venta'],
                        'precio_compra'    => (float) $prod['precio_compra'],
                        'unidad_principal' => $prod['unidad_principal'],
                        'multi_inventario' => (bool) ($prod['multi_inventario'] ?? false),
                        'cantidad_empaque' => (float) ($prod['cantidad_empaque'] ?? 1),
                        'stock_kilos'      => (float) $prod['stock_kilos'],
                        'stock_piezas'     => (float) $prod['stock_piezas'],
                        'stock_cajas'      => (float) $prod['stock_cajas'],
                    ],
                    'proveedor' => [
                        'id'     => $matchedProv['id'],
                        'nombre' => $matchedProv['nombre'],
                    ],
                    'kilos' => $kilos + $gramos / 1000.0,
                    'kg_int' => $kilos, 'gramos' => $gramos,
                    'verificacion' => $ver,
                    'piezas' => $piezas,
                    'precio_venta_parseado' => $precio,
                ];
            }
        } catch (Throwable $e) {
            error_log('[barcode parse supplier] ' . $e->getMessage());
        }
    }

    if (!$result['matched']) {
        $st = $pdo->prepare('SELECT * FROM productos WHERE codigo = :c');
        $st->execute([':c' => $raw]);
        $prod = $st->fetch();
        if ($prod) {
            $result = [
                'raw' => $raw, 'matched' => true, 'mode' => 'common',
                'producto' => [
                    'id'               => $prod['id'],
                    'codigo'           => $prod['codigo'],
                    'nombre'           => $prod['nombre'],
                    'precio_venta'     => (float) $prod['precio_venta'],
                    'precio_compra'    => (float) $prod['precio_compra'],
                    'unidad_principal' => $prod['unidad_principal'],
                    'multi_inventario' => (bool) ($prod['multi_inventario'] ?? false),
                    'cantidad_empaque' => (float) ($prod['cantidad_empaque'] ?? 1),
                    'stock_kilos'      => (float) $prod['stock_kilos'],
                    'stock_piezas'     => (float) $prod['stock_piezas'],
                    'stock_cajas'      => (float) $prod['stock_cajas'],
                ],
                'kilos' => 0.0, 'gramos' => 0, 'verificacion' => null,
                'piezas' => 0, 'precio_venta_parseado' => null,
            ];
        }
    }

    json_response($result);
}

fail(404, 'Barcode endpoint no encontrado', [
    'codigo' => 'ERR-RUTA-007', 'nombre' => 'Ruta barcode inválida',
    'fix' => 'Usar POST /api/barcode/parse con body {barcode: "..."}']);

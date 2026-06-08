# Barcode Auto-Detect Supplier Implementation Plan

> **For agentic workers:** Use `mobiai-mobile-executing-plans-with-subagents` (recommended) or `mobiai-mobile-executing-plans` to implement this plan task-by-task. Steps use checkbox syntax for tracking.

**Goal:** Replace manual supplier selector in POS with automatic supplier detection from barcode verification digits. Parse kilos, grams, pieces per box, and sale price from barcode.

**Architecture:** The supplier's barcode_config defines positional fields in the barcode string. The `ver_start/ver_length` field stores verification digits that uniquely identify the supplier. On scan, the backend iterates all suppliers with parser enabled, extracts verification digits, and matches against the stored `ver_value` to identify the supplier. The matched supplier's config is then used to parse product code, weight, pieces, and price.

**Tech Stack:** PHP 8.2 backend, MariaDB, React 19 frontend with shadcn/ui

**Platform:** Web (React)

---

### Task 1: Database schema — add new columns to proveedores

**Files:**
- Modify: `database/01_schema.sql:87-88`
- Modify: `database/02_seed.sql:20-29`

- [ ] **Step 1: Add schema columns**

Add to `01_schema.sql` in the `proveedores` table:
```sql
  bc_ver_value  VARCHAR(20)  NOT NULL DEFAULT '',
  bc_pz_start   SMALLINT     NOT NULL DEFAULT 0,
  bc_pz_length  SMALLINT     NOT NULL DEFAULT 0,
  bc_pv_start   SMALLINT     NOT NULL DEFAULT 0,
  bc_pv_length  SMALLINT     NOT NULL DEFAULT 0,
```

Columns go after `bc_ver_length`.

- [ ] **Step 2: Add ALTER TABLE to apply to existing DB**

Create `database/03_multi_inventario.sql` (rename to `04_barcode_extras.sql` to run after 03):

```sql
ALTER TABLE proveedores
  ADD COLUMN bc_ver_value  VARCHAR(20) NOT NULL DEFAULT '' AFTER bc_ver_length,
  ADD COLUMN bc_pz_start   SMALLINT    NOT NULL DEFAULT 0  AFTER bc_ver_value,
  ADD COLUMN bc_pz_length  SMALLINT    NOT NULL DEFAULT 0  AFTER bc_pz_start,
  ADD COLUMN bc_pv_start   SMALLINT    NOT NULL DEFAULT 0  AFTER bc_pz_length,
  ADD COLUMN bc_pv_length  SMALLINT    NOT NULL DEFAULT 0  AFTER bc_pv_start;

UPDATE proveedores SET bc_ver_value = '17' WHERE id = (SELECT id FROM (SELECT id FROM proveedores WHERE nombre = 'Empacadora Don Pedro') AS tmp);
```

- [ ] **Step 3: Update seed data**

In `02_seed.sql`, update the `Empacadora Don Pedro` INSERT to include new fields:
```sql
  1, 2, 4, 12, 2, 15, 2, 19, 2, '17', 0, 0, 0, 0, NOW(6))
```

---

### Task 2: Update backend helper and CRUD for new fields

**Files:**
- Modify: `backend/lib/helpers.php:46-67` — serialize_proveedor
- Modify: `backend/api/proveedores.php:15-34` — pv_params

- [ ] **Step 1: Update serialize_proveedor**

Add to the `barcode_config` array in `helpers.php`:
```php
    'ver_value'      => $row['bc_ver_value'],
    'pz_start'       => (int) $row['bc_pz_start'],
    'pz_length'      => (int) $row['bc_pz_length'],
    'pv_start'       => (int) $row['bc_pv_start'],
    'pv_length'      => (int) $row['bc_pv_length'],
```

- [ ] **Step 2: Update pv_params**

In `proveedores.php`, add to the `pv_params` function:
```php
    ':bvv'  => (string) ($bc['ver_value']  ?? ''),
    ':bpzs' => (int) ($bc['pz_start']  ?? 0),
    ':bpzl' => (int) ($bc['pz_length'] ?? 0),
    ':bpvs' => (int) ($bc['pv_start']  ?? 0),
    ':bpvl' => (int) ($bc['pv_length'] ?? 0),
```

And update the INSERT/UPDATE queries to include the new column names:
```sql
  bc_ver_value, bc_pz_start, bc_pz_length, bc_pv_start, bc_pv_length
  :bvv, :bpzs, :bpzl, :bpvs, :bpvl
```

---

### Task 3: Rewrite barcode.php for auto-detect supplier

**Files:**
- Modify: `backend/api/barcode.php` — full rewrite

- [ ] **Step 1: Rewrite parsing logic**

Replace the current `barcode.php`:

```php
<?php
// ============================================================
// /api/barcode/parse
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
        'piezas' => 0, 'precio_venta' => null,
    ];

    // Step 1: try to match supplier by verification digits
    $st = $pdo->prepare('SELECT * FROM proveedores WHERE bc_enabled = 1');
    $st->execute();
    $matchedProv = null;
    $matchedConfig = null;

    while ($prov = $st->fetch()) {
        $vs = (int) $prov['bc_ver_start'] - 1;
        $vl = (int) $prov['bc_ver_length'];
        $expected = $prov['bc_ver_value'];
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
            $cs = (int) $matchedProv['bc_code_start'] - 1; $cl = (int) $matchedProv['bc_code_length'];
            $ks = (int) $matchedProv['bc_kg_start']   - 1; $kl = (int) $matchedProv['bc_kg_length'];
            $gs = (int) $matchedProv['bc_gr_start']   - 1; $gl = (int) $matchedProv['bc_gr_length'];
            $vs = (int) $matchedProv['bc_ver_start']  - 1; $vl = (int) $matchedProv['bc_ver_length'];
            $pzs = (int) $matchedProv['bc_pz_start']  - 1; $pzl = (int) $matchedProv['bc_pz_length'];
            $pvs = (int) $matchedProv['bc_pv_start']  - 1; $pvl = (int) $matchedProv['bc_pv_length'];

            $code   = substr($raw, $cs, $cl);
            $kilos  = (int) (substr($raw, $ks, $kl) ?: '0');
            $gramos = (int) (substr($raw, $gs, $gl) ?: '0');
            $ver    = $vl > 0 ? substr($raw, $vs, $vl) : null;
            $piezas = ($pzs >= 0 && $pzl > 0) ? (int) (substr($raw, $pzs, $pzl) ?: '0') : 0;
            $precio_venta = ($pvs >= 0 && $pvl > 0) ? (float) (substr($raw, $pvs, $pvl) ?: '0') : null;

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
                        'multi_inventario' => (bool) $prod['multi_inventario'],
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
                    'precio_venta_parseado' => $precio_venta,
                ];
            }
        } catch (Throwable $e) {
            error_log('[barcode parse supplier] ' . $e->getMessage());
        }
    }

    if (!$result['matched']) {
        // Fallback: look up full barcode as product code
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
                    'multi_inventario' => (bool) $prod['multi_inventario'],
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

fail(404, 'Barcode endpoint no encontrado');
```

---

### Task 4: Update Proveedores.jsx — add new fields to form

**Files:**
- Modify: `frontend/src/pages/Proveedores.jsx:19-25` — emptyConfig
- Modify: `frontend/src/pages/Proveedores.jsx:143-154` — parser fields grid

- [ ] **Step 1: Update emptyConfig**

```jsx
const emptyConfig = {
  enabled: false,
  code_start: 2, code_length: 4,
  kg_start: 12, kg_length: 2,
  gr_start: 15, gr_length: 2,
  ver_start: 19, ver_length: 2, ver_value: "",
  pz_start: 1, pz_length: 0,
  pv_start: 1, pv_length: 0,
};
```

Update sample SAMPLE if needed or keep as-is.

- [ ] **Step 2: Add new fields to the grid**

Add after the `Verif. largo` field:
```jsx
<div><Label className="overline">Valor verif.</Label><Input value={cfg.ver_value} onChange={(e) => setBC("ver_value", e.target.value)} className="mt-2 font-mono" placeholder="Ej: 17" /></div>
<div><Label className="overline">Pz inicio</Label><Input type="number" value={cfg.pz_start} onChange={(e) => setBC("pz_start", Number(e.target.value))} className="mt-2 font-mono" /></div>
<div><Label className="overline">Pz largo</Label><Input type="number" value={cfg.pz_length} onChange={(e) => setBC("pz_length", Number(e.target.value))} className="mt-2 font-mono" /></div>
<div><Label className="overline">PV inicio</Label><Input type="number" value={cfg.pv_start} onChange={(e) => setBC("pv_start", Number(e.target.value))} className="mt-2 font-mono" /></div>
<div><Label className="overline">PV largo</Label><Input type="number" value={cfg.pv_length} onChange={(e) => setBC("pv_length", Number(e.target.value))} className="mt-2 font-mono" /></div>
```

- [ ] **Step 3: Update the preview block**

Add after `Verif.` line in the preview:
```jsx
{cfg.pz_length > 0 && <div>Piezas: <span className="font-semibold text-[#0047FF]">{preview?.pz}</span></div>}
{cfg.pv_length > 0 && <div>Precio: <span className="font-semibold text-[#0047FF]">{preview?.pv}</span></div>}
```

And update the preview computation to include pz and pv:
```jsx
const pz = cfg.pz_length > 0 ? SAMPLE.slice(cfg.pz_start - 1, cfg.pz_start - 1 + cfg.pz_length) : "—";
const pv = cfg.pv_length > 0 ? SAMPLE.slice(cfg.pv_start - 1, cfg.pv_start - 1 + cfg.pv_length) : "—";
preview = { code, kg, gr, ver, pz, pv };
```

---

### Task 5: Update POS.jsx — remove supplier selector, update handleScan

**Files:**
- Modify: `frontend/src/pages/POS.jsx` — remove supplier selector, update scan logic

- [ ] **Step 1: Remove supplier state and variables**

Remove from POS.jsx:
- `proveedorId` state variable (line 30)
- Remove Select block (lines 229-238)
- Remove `proveedores` from state and loadAll (lines 29, 46-49, 51-53) ONLY if not used elsewhere; proveedores is still needed for something else? Let me check.

Actually, `proveedores` is ONLY used in the supplier select filter. So we can remove it entirely.

Remove:
```jsx
const [proveedores, setProveedores] = useState([]);  // line 29
const [proveedorId, setProveedorId] = useState("none"); // line 30
```

From loadAll:
```jsx
const [p, c, pr] = await Promise.all([
  api.get("/productos"),
  api.get("/clientes"),
  api.get("/proveedores"),
]);
setProductos(p.data);
setClientes(c.data);
setProveedores(pr.data);
```
Change to:
```jsx
const [p, c] = await Promise.all([
  api.get("/productos"),
  api.get("/clientes"),
]);
setProductos(p.data);
setClientes(c.data);
```

- [ ] **Step 2: Remove the proveedor Select from JSX**

Remove the entire Select block in the scan barcode section (lines 223-248):
```jsx
<div className="flex-1">
  <Label className="overline">Proveedor (parser de barras)</Label>
  <Select value={proveedorId} onValueChange={setProveedorId}>
    // ...
  </Select>
</div>
```

Also remove `Select, SelectContent, SelectItem, SelectTrigger, SelectValue` imports if no longer used.

- [ ] **Step 3: Update handleScan to not send proveedor_id**

```jsx
const handleScan = async (raw) => {
  setScanInput("");
  setShowCamera(false);
  try {
    const { data } = await api.post("/barcode/parse", {
      barcode: raw.trim(),
    });
    if (data.matched && data.producto) {
      if (data.mode === "supplier" && data.kilos > 0) {
        const precio = data.precio_venta_parseado || data.producto.precio_venta;
        addItem(data.producto, data.kilos, data.piezas || 0, 0);
        toast.success(`+${fmtNumber(data.kilos, 3)} kg · ${data.producto.nombre}`);
      } else {
        addItem(data.producto);
        toast.success(`+1 · ${data.producto.nombre}`);
      }
    } else {
      toast.error(`Código no reconocido: ${raw}`);
    }
  } catch (e) {
    toast.error(formatApiErrorDetail(e.response?.data?.detail) || "Error al leer código");
  }
  inputRef.current?.focus();
};
```

- [ ] **Step 4: Update addItem to accept override precio_venta**

Currently addItem always uses the product's catalog price. When the barcode contains a sale price, we should use that instead:

```jsx
const addItem = (producto, cantidad_kilos = 0, cantidad_piezas = 0, cantidad_cajas = 0, precio_override = null) => {
  ...
  const precio = precio_override || Number(producto.precio_venta) || 0;
  const subtotal = precio * qty;
  setItems((prev) => [
    ...prev,
    {
      ...
      precio_unitario: precio,
      subtotal,
    },
  ]);
};
```

Then in handleScan:
```jsx
addItem(data.producto, data.kilos, data.piezas || 0, 0, data.precio_venta_parseado || undefined);
```

---

### Task 6: Apply migration to DB and rebuild

- [ ] **Step 1: Run ALTER TABLE**

```bash
docker compose exec mariadb mariadb -u root -pventaspos_root ventaspos -e "
ALTER TABLE proveedores
  ADD COLUMN bc_ver_value  VARCHAR(20) NOT NULL DEFAULT '' AFTER bc_ver_length,
  ADD COLUMN bc_pz_start   SMALLINT    NOT NULL DEFAULT 0  AFTER bc_ver_value,
  ADD COLUMN bc_pz_length  SMALLINT    NOT NULL DEFAULT 0  AFTER bc_pz_start,
  ADD COLUMN bc_pv_start   SMALLINT    NOT NULL DEFAULT 0  AFTER bc_pz_length,
  ADD COLUMN bc_pv_length  SMALLINT    NOT NULL DEFAULT 0  AFTER bc_pv_start;
UPDATE proveedores SET bc_ver_value = '17' WHERE nombre = 'Empacadora Don Pedro';
"
```

- [ ] **Step 2: Rebuild backend**

```bash
docker compose build backend
docker compose up -d backend
```

- [ ] **Step 3: Test the full flow**

```bash
# Test barcode parse without supplier ID
curl -s -b cookies.txt -X POST http://localhost:8080/api/barcode/parse \
  -H "Content-Type: application/json" \
  -d '{"barcode":"0090010202127560017"}'
# Expected: matched=true, mode=supplier, kilos=27.6, proveedor=Empacadora Don Pedro
```

---

### Task 7: Add `cantidad_empaque` to products

**Files:**
- Modify: `database/01_schema.sql:110` — add column
- Modify: `backend/lib/helpers.php:17-30` — serialize_producto
- Modify: `backend/api/productos.php:49-56` — prod_params
- Modify: `frontend/src/pages/Productos.jsx` — form + empty
- Modify: `frontend/src/pages/POS.jsx:61-68` — addItem default
- Modify: `frontend/src/pages/Compras.jsx:56-62` — addItem default

- [ ] **Step 1: DB schema**

Add to `01_schema.sql` after `multi_inventario`:
```sql
  cantidad_empaque DECIMAL(10,3) NOT NULL DEFAULT 1,
```

And migrate existing DB:
```sql
ALTER TABLE productos ADD COLUMN cantidad_empaque DECIMAL(10,3) NOT NULL DEFAULT 1 AFTER multi_inventario;
```

- [ ] **Step 2: Backend serialize**

In `helpers.php`, add to `serialize_producto`:
```php
    'cantidad_empaque' => (float) $p['cantidad_empaque'],
```

- [ ] **Step 3: Backend prod_params**

In `productos.php`, add to INSERT/UPDATE params:
```php
    ':ce' => (float) ($b['cantidad_empaque'] ?? 1),
```
Add to SQL columns:
```sql
cantidad_empaque, ...
:ce, ...
```

- [ ] **Step 4: Frontend Productos.jsx — add to empty + form**

Update empty:
```jsx
const empty = {
  codigo: "", nombre: "", descripcion: "",
  proveedor_id: "", unidad_principal: "piezas", multi_inventario: false,
  cantidad_empaque: 1,
  precio_venta: 0, precio_compra: 0,
  stock_kilos: 0, stock_piezas: 0, stock_cajas: 0,
};
```

Add field to form, after the multi_inventario checkbox, before precio fields:
```jsx
<div>
  <Label className="overline">
    {form.unidad_principal === "kilos" ? "KG por empaque" :
     form.unidad_principal === "cajas" ? "Cajas por empaque" :
     "Piezas por empaque"}
  </Label>
  <Input type="number" step="0.001" value={form.cantidad_empaque}
    onChange={(e) => setForm({ ...form, cantidad_empaque: Number(e.target.value) })}
    className="mt-2 font-mono" />
</div>
```

- [ ] **Step 5: Frontend POS.jsx — use cantidad_empaque as default**

In `addItem`:
```jsx
if (!cantidad_kilos && !cantidad_piezas && !cantidad_cajas) {
  if (producto.unidad_principal === "kilos") cantidad_kilos = producto.cantidad_empaque || 1;
  else if (producto.unidad_principal === "cajas") cantidad_cajas = producto.cantidad_empaque || 1;
  else cantidad_piezas = producto.cantidad_empaque || 1;
}
```

- [ ] **Step 6: Frontend Compras.jsx — same default logic**

Same change as POS.jsx addItem.

---

### Verification Checklist

- [ ] Create supplier with barcode parser → `ver_value` is saved correctly
- [ ] Scan barcode with matching verification digits → auto-detects supplier
- [ ] Scan barcode without matching verification digits → falls back to common lookup
- [ ] POS no longer has supplier selector
- [ ] Parsed kilos/grams correctly summed
- [ ] Parsed pieces added correctly
- [ ] Parsed sale price overrides catalog price when present
- [ ] Existing products with simple codes still scannable (fallback mode)

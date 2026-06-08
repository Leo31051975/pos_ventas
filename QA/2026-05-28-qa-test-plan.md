# VentasPOS — Plan de Pruebas QA (Punto a Punto)

> **Para ejecución:** Usar `mobiai-mobile-executing-plans-with-subagents` para despachar un agente por suite.

**Objetivo:** Validar funcionalidad completa del sistema VentasPOS: autenticación, control de acceso, CRUD de catálogos, ciclo de ventas y compras, reportes, tickets, inventario, escaneo de códigos de barras y cancelaciones.

**Arquitectura:** Frontend React 19 + CRACO, Backend PHP 8.2 (sin framework), MariaDB 10.11, Docker Compose.

**Stack de pruebas:** API tests via curl/Postman, E2E via Playwright o manual, validación DB directa.

**Plataforma:** Web

---

## Convenciones

- `env.TEMP` = variable de entorno TEMP en Windows
- Admin login: `curl -c "$env:TEMP\cookies.txt" -X POST http://localhost:8080/api/auth/login -H "Content-Type: application/json" -d '{\"email\":\"admin@ventaspos.com\",\"password\":\"Admin123!\"}'`
- Para test con cookies: `-b "$env:TEMP\cookies.txt"`
- Todos los IDs son UUIDs — usar folio, código, email o nombre para assertions

---

## Suite 1: Autenticación y Control de Acceso

### 1.1 Login exitoso

**Precondición:** Backend corriendo, seed de usuarios ejecutado (3 usuarios demo).

**Input:** `POST /api/auth/login` con cada par válido.

**Pasos:**
1. Login admin: email=`admin@ventaspos.com`, password=`Admin123!`
2. Login vendedor: email=`vendedor@ventaspos.com`, password=`Vendedor123!`
3. Login almacenista: email=`almacen@ventaspos.com`, password=`Almacen123!`

**Esperado:** HTTP 200, body tiene `id, email, name, role, auth_provider: "password"`. Cookie `access_token` y `refresh_token` seteadas.

**Comando:**
```powershell
$body = '{"email":"admin@ventaspos.com","password":"Admin123!"}' | Set-Content "$env:TEMP\login_admin.json" -Encoding ASCII
curl.exe -s -c "$env:TEMP\cookies_admin.txt" -X POST http://localhost:8080/api/auth/login -H "Content-Type: application/json" -d "@$env:TEMP\login_admin.json"
```

### 1.2 Login con credenciales inválidas

**Input:** email=`admin@ventaspos.com`, password=`wrongpass`

**Esperado:** HTTP 401, `{"detail":"Email o contraseña incorrectos"}`

### 1.3 Login con email vacío / sin campo

**Input:** `POST /api/auth/login` con `{}` o sin email/password

**Esperado:** HTTP 400, `{"detail":"Campo requerido: email"}` (o password)

### 1.4 Bloqueo por fuerza bruta (5 intentos fallidos)

**Input:** 6 intentos con email=`admin@ventaspos.com`, password=`wrong`

**Esperado:** Intento 1-5: HTTP 401. Intento 6: HTTP 429 `{"detail":"Demasiados intentos. Intenta en 15 minutos."}`

### 1.5 Logout

**Input:** `POST /api/auth/logout`

**Esperado:** HTTP 200, cookies limpiadas. GET `/api/auth/me` sin cookies → HTTP 401.

### 1.6 GET /api/auth/me con token válido

**Input:** `GET /api/auth/me` con cookies de sesión activa

**Esperado:** HTTP 200, body con `id, email, name, role`

### 1.7 GET /api/auth/me sin token

**Input:** `GET /api/auth/me` sin cookies

**Esperado:** HTTP 401, `{"detail":"No autenticado"}`

### 1.8 Refresh token

**Input:** `POST /api/auth/refresh` con `refresh_token` cookie

**Esperado:** HTTP 200, nueva `access_token` cookie seteada

### 1.9 Registro de nuevo usuario

**Input:** `POST /api/auth/register` con email único, password, name, role

**Esperado:** HTTP 200, body con datos del usuario creado, cookies seteadas. Duplicado → HTTP 400.

### 1.10 Control de acceso por rol — endpoint protegido

**Input:** Probar cada endpoint protegido con cada rol:

| Endpoint | admin | vendedor | almacenista |
|---|---|---|---|
| `POST/DELETE /api/productos` | ✅ 200 | ❌ 403 | ✅ 200 |
| `POST/DELETE /api/ventas` | ✅ 200 | ✅ 200 | ❌ 403 |
| `POST /api/compras` | ✅ 200 | ❌ 403 | ✅ 200 |
| `DELETE /api/clientes` | ✅ 200 | ✅ 200 | ❌ 403 |
| `GET/DELETE /api/users` | ✅ 200 | ❌ 403 | ❌ 403 |
| `DELETE /api/proveedores` | ✅ 200 | ❌ 403 | ❌ 403 |

**Esperado:** Según matriz — 200 si tiene permiso, 403 `Permiso denegado` si no.

---

## Suite 2: Catálogo de Productos

### 2.1 GET /api/productos

**Precondición:** Seed ejecutado (5+ productos).

**Input:** `GET /api/productos`

**Esperado:** HTTP 200, array con todos los productos. Cada uno tiene: id, codigo, nombre, descripcion, proveedor_id, unidad_principal, multi_inventario, cantidad_empaque, precio_venta, precio_compra, stock_kilos, stock_piezas, stock_cajas, created_at. Ordenado por nombre ASC.

### 2.2 GET /api/productos/by-codigo/{codigo}

**Input:** `GET /api/productos/by-codigo/0900`

**Esperado:** HTTP 200, producto con codigo="0900", nombre="Manzana Roja Premium"

**Input:** `GET /api/productos/by-codigo/INEXISTENTE`

**Esperado:** HTTP 404, `{"detail":"Producto no encontrado"}`

### 2.3 POST /api/productos — crear producto

**Input:** POST con todos los campos opcionales
```json
{
  "codigo": "TEST001",
  "nombre": "Producto Test QA",
  "descripcion": "Creado en prueba",
  "proveedor_id": null,
  "unidad_principal": "kilos",
  "multi_inventario": true,
  "cantidad_empaque": 25,
  "precio_venta": 199.99,
  "precio_compra": 100,
  "stock_kilos": 500,
  "stock_piezas": 0,
  "stock_cajas": 10
}
```

**Esperado:** HTTP 200, body con el producto creado (incluye id UUID). Verificar: codigo, nombre, unidad_principal="kilos", multi_inventario=true, cantidad_empaque=25.

### 2.4 POST /api/productos — código duplicado

**Input:** POST con `codigo` ya existente.

**Esperado:** HTTP 400, `{"detail":"Ya existe un producto con ese código"}`

### 2.5 POST /api/productos — campos requeridos

**Input:** POST sin `codigo` o sin `nombre`.

**Esperado:** HTTP 400

### 2.6 PUT /api/productos/{id} — actualizar producto

**Input:** PUT con cambios en nombre, precio_venta, stock_kilos.

**Esperado:** HTTP 200. GET posterior refleja cambios.

### 2.7 DELETE /api/productos/{id}

**Precondición:** Producto sin ventas/compras asociadas (o con FK `RESTRICT`).

**Esperado:** HTTP 200. GET posterior → 404.

### 2.8 Stock negativo (edge case)

**Input:** Crear venta con más cantidad de producto que el stock actual.

**Esperado:** La venta se crea exitosamente (NO hay validación de stock, el stock queda en negativo). Documentar como comportamiento actual.

---

## Suite 3: Proveedores y Parser de Códigos de Barras

### 3.1 CRUD Proveedores

**Input:** POST/PUT/GET/DELETE `/api/proveedores`

**Esperado:** Creación correcta, actualización, listado, eliminación (solo admin). Verificar serialización de `barcode_config`.

### 3.2 Configuración completa del parser

**Input:** PUT `/api/proveedores/{id}` con `barcode_config` completo:
```json
{
  "barcode_config": {
    "enabled": true,
    "code_start": 2, "code_length": 4,
    "kg_start": 12, "kg_length": 2,
    "gr_start": 15, "gr_length": 2,
    "ver_start": 18, "ver_length": 2, "ver_value": "17",
    "pz_start": 7, "pz_length": 2,
    "pv_start": 9, "pv_length": 4
  }
}
```

**Esperado:** GET posterior retorna la config completa.

### 3.3 POST /api/barcode/parse — auto-detect proveedor

**Precondición:** Proveedor "Empacadora Don Pedro" con parser habilitado, ver_value="17", ver_start=18. Producto con codigo="0900".

**Input:** `{"barcode":"0090010202127560017"}` (19 chars)

**Esperado:**
```json
{
  "matched": true,
  "mode": "supplier",
  "proveedor": { "nombre": "Empacadora Don Pedro" },
  "producto": { "codigo": "0900" },
  "kilos": 27.06,
  "gramos": 60,
  "verificacion": "17"
}
```

### 3.4 POST /api/barcode/parse — fallback (código común)

**Input:** `{"barcode":"COCA600"}`

**Esperado:** `matched: true, mode: "common"`, producto Coca-Cola 600ml

### 3.5 POST /api/barcode/parse — código no reconocido

**Input:** `{"barcode":"9999999999999"}`

**Esperado:** `matched: false`

### 3.6 Parser con piezas y precio

**Input:** Barcode config con pz_start/pz_length y pv_start/pv_length configurados, barcode que incluye esos campos.

**Esperado:** `piezas > 0` y `precio_venta_parseado > 0` en el response.

---

## Suite 4: Clientes

### 4.1 CRUD Clientes

**Input:** POST/PUT/GET/DELETE `/api/clientes`

**Esperado:** Creación correcta (solo `nombre` requerido), actualización, listado, eliminación. Campos: nombre, rfc, email, telefono, direccion.

### 4.2 Cliente con todos los campos

**Input:** POST con nombre, rfc, email, telefono, direccion completos.

**Esperado:** Todos los campos guardados y retornados correctamente.

### 4.3 PUT /api/clientes/{id} — sobrescritura de campos

**Input:** PUT solo con `nombre`. Verificar que rfc, email, etc. se vacían.

**Esperado:** Los campos no enviados se guardan como `""` (comportamiento actual — documentar).

---

## Suite 5: Ventas (Ciclo Completo)

### 5.1 POST /api/ventas — crear venta

**Precondición:** Productos con stock suficiente, cliente existente.

**Input:**
```json
{
  "cliente_id": "<UUID de Cliente Mostrador>",
  "items": [
    {
      "producto_id": "<UUID de Manzana Roja Premium>",
      "cantidad_kilos": 2.5,
      "cantidad_piezas": 3,
      "cantidad_cajas": 1,
      "precio_unitario": 49.90,
      "subtotal": 174.65
    },
    {
      "producto_id": "<UUID de Coca-Cola 600ml>",
      "cantidad_piezas": 6,
      "precio_unitario": 18.00,
      "subtotal": 108.00
    }
  ],
  "metodo_pago": "efectivo",
  "referencia_pago": "",
  "total": 282.65,
  "notas": ""
}
```

**Esperado:** HTTP 200. Body contiene:
- `folio` = `"V-000001"` (incrementa)
- `status` = `"completada"`
- `cliente_nombre` = "Cliente Mostrador"
- `items` array con los 2 items
- Stock reducido: Manzana kilos = 100 - 2.5 = 97.5, piezas = 0 → 0, cajas = 0 → 0. Coca piezas = 240 - 6 = 234.

### 5.2 Venta sin cliente (público en general)

**Input:** POST `/api/ventas` sin `cliente_id`

**Esperado:** `cliente_nombre` = `"Público en general"`

### 5.3 Venta con métodos de pago

**Input:** Probar los 3 métodos: `"efectivo"`, `"transferencia"`, `"tarjeta"`

**Esperado:** Cada uno guarda correctamente. Con `referencia_pago` opcional.

### 5.4 Venta con items vacío

**Input:** `{"items": []}`

**Esperado:** HTTP 400, `{"detail":"items requerido"}`

### 5.5 Venta con método de pago inválido

**Input:** `{"items": [...], "metodo_pago": "cheque"}`

**Esperado:** HTTP 400, `{"detail":"metodo_pago inválido"}`

### 5.6 GET /api/ventas — historial

**Input:** `GET /api/ventas`

**Esperado:** HTTP 200, array con ventas (máx 1000). Cada venta incluye `items`. Ordenado por created_at DESC. El `total` es float, calculado en backend.

### 5.7 GET /api/ventas/{id}

**Input:** `GET /api/ventas/<folio o UUID>`

**Esperado:** HTTP 200, objeto de venta con items.

### 5.8 Cancelar venta

**Precondición:** Venta existente con status "completada".

**Input:** `POST /api/ventas/{id}/cancel`

**Esperado:**
- HTTP 200, `{"ok": true}`
- `status` = `"cancelada"`, `cancelled_at` no nulo
- Stock restaurado (+2.5 kg manzana, +6 piezas coca)
- No se puede cancelar de nuevo (HTTP 400, `"Ya está cancelada"`)

---

## Suite 6: Compras (Ciclo Completo)

### 6.1 POST /api/compras — crear compra

**Precondición:** Proveedor existente, productos existentes.

**Input:**
```json
{
  "proveedor_id": "<UUID de Empacadora Don Pedro>",
  "items": [
    {
      "producto_id": "<UUID de Pera Bartlett>",
      "cantidad_kilos": 100,
      "precio_unitario": 42,
      "subtotal": 4200
    }
  ],
  "metodo_pago": "transferencia",
  "referencia_pago": "SPEI12345",
  "total": 4200,
  "notas": "Compra de prueba QA"
}
```

**Esperado:** HTTP 200. Folio `"C-000001"`. Stock de Pera incrementado: 50 + 100 = 150 kg. Status "completada".

### 6.2 Compra sin proveedor

**Input:** POST `/api/compras` sin `proveedor_id`

**Esperado:** HTTP 400

### 6.3 Cancelar compra

**Input:** `POST /api/compras/{id}/cancel`

**Esperado:** Stock revertido (-100 kg Pera). Doble cancelación → HTTP 400.

### 6.4 Concurrencia de folios (edge case)

**Nota:** `next_folio()` usa `COUNT(*)` sin `FOR UPDATE`. Bajo concurrencia, dos requests simultáneos pueden obtener el mismo folio. Probar con 2+ requests paralelos y verificar unicidad.

---

## Suite 7: Dashboard

### 7.1 GET /api/dashboard/stats

**Precondición:** Al menos 1 venta y 1 compra creadas HOY.

**Input:** `GET /api/dashboard/stats`

**Esperado:**
```json
{
  "ventas_hoy_total": 282.65,
  "ventas_hoy_count": 1,
  "compras_hoy_total": 4200,
  "compras_hoy_count": 1,
  "productos_count": 6,
  "clientes_count": 3,
  "proveedores_count": 2
}
```

### 7.2 Dashboard sin datos del día

**Input:** Sin ventas/compras hoy.

**Esperado:** `ventas_hoy_total=0.0, ventas_hoy_count=0, compras_hoy_total=0.0, compras_hoy_count=0`

---

## Suite 8: Reportes

### 8.1 GET /api/reportes/ventas-por-cliente

**Esperado:** Array agrupado por cliente, solo ventas completadas. Cada entry: `cliente_id, cliente_nombre, total, ventas` (count). Ordenado por total DESC.

### 8.2 GET /api/reportes/compras-por-proveedor

**Esperado:** Array agrupado por proveedor, solo compras completadas. Cada entry: `proveedor_id, proveedor_nombre, total, compras` (count). Ordenado por total DESC.

### 8.3 GET /api/reportes/inventario

**Esperado:**
```json
{
  "productos": [/* todos los productos */],
  "totales": { "total_kilos": N, "total_piezas": N, "total_cajas": N }
}
```

### 8.4 GET /api/reportes/ventas-por-producto

**Esperado:** Array agrupado por producto. Cada entry: `producto_id, codigo, nombre, kilos, piezas, cajas, total`. Ordenado por total DESC. Productos eliminados: nombre="(eliminado)", codigo="".

---

## Suite 9: Gestión de Usuarios

### 9.1 CRUD Usuarios (solo admin)

**Input:** GET/POST/PUT/DELETE `/api/users`

**Esperado:**
- Listar todos los usuarios
- Crear: email único, password, name, role (default "vendedor")
- Actualizar: solo name, role, password (opcional). Email no cambiable.
- Eliminar: no permite eliminarse a sí mismo (HTTP 400)
- No-admin no puede acceder (HTTP 403)

---

## Suite 10: Frontend — Login y Navegación

### 10.1 Login page carga

**Input:** GET `http://localhost:3000/login`

**Esperado:** HTML con formulario de login, campos pre-rellenados con admin@ventaspos.com / Admin123!, botón "Entrar", cuentas demo visibles.

### 10.2 Login exitoso vía UI

**Input:** Click "Entrar" con credenciales admin.

**Esperado:** Redirección a Dashboard (`/`). Sidebar visible con todas las opciones.

### 10.3 Sidebar filtrado por rol

**Input:** Login como vendedor.

**Esperado:** Sidebar muestra: Dashboard, POS, Ventas, Productos, Clientes, Reportes. NO muestra: Compras, Proveedores, Usuarios.

**Input:** Login como almacenista.

**Esperado:** Sidebar muestra: Dashboard, Compras, Productos, Proveedores, Reportes. NO muestra: POS, Ventas, Clientes, Usuarios.

### 10.4 Logout vía UI

**Input:** Click en "Cerrar sesión" en sidebar.

**Esperado:** Redirección a `/login`.

### 10.5 Protección de rutas

**Input:** Navegar a `/pos` sin autenticar.

**Esperado:** Redirección a `/login`.

**Input:** Login como almacenista, navegar a `/pos`.

**Esperado:** Mensaje "Acceso denegado — Tu rol (almacenista) no tiene permiso".

---

## Suite 11: Frontend — POS (Punto de Venta)

### 11.1 POS carga con productos y clientes

**Input:** Navegar a `/pos`.

**Esperado:** Input de escaneo visible, botón de cámara, selector de cliente, tabla de carrito vacía, total en $0.

### 11.2 Agregar producto por búsqueda

**Input:** Escribir "Manzana" en búsqueda, click en producto.

**Esperado:** Producto agregado al carrito con cantidad por empaque (1 kg). KG input editable. Pz/Cj muestran "—" (multi_inventario=false). Subtotal calculado: precio_venta * cantidad.

### 11.3 Agregar múltiples productos

**Input:** Agregar 3 productos distintos.

**Esperado:** 3 filas en el carrito. Total suma de subtotales.

### 11.4 Modificar cantidades

**Input:** Cambiar cantidad KG de un producto con `multi_inventario=true`.

**Esperado:** Subtotal se recalcula. Total se actualiza.

### 11.5 Eliminar producto del carrito

**Input:** Click en icono de papelera.

**Esperado:** Fila eliminada. Total actualizado.

### 11.6 Escaneo de código de barras

**Input:** Escribir `0090010202127560017` en el input de escaneo, Enter.

**Esperado:** Producto "Manzana Roja Premium" (o "Pollo R0") agregado con 27.06 kg. Toast con "+27.06 kg · [nombre]" y "Proveedor: Empacadora Don Pedro".

### 11.7 Escaneo sin proveedor (código común)

**Input:** Escribir `COCA600` en el escáner.

**Esperado:** Producto Coca-Cola agregado con default cantidad_empaque (1 pieza).

### 11.8 Código de barras no reconocido

**Input:** Escanear `99999999`.

**Esperado:** Toast error "Código no reconocido: 99999999".

### 11.9 Finalizar venta — sin productos

**Input:** Click "Cobrar y finalizar" con carrito vacío.

**Esperado:** Toast error "Agrega al menos un producto".

### 11.10 Finalizar venta — sin referencia tarjeta

**Input:** Seleccionar método "tarjeta", no escribir referencia, click finalizar.

**Esperado:** Toast error "Captura la referencia de la terminal bancaria".

### 11.11 Finalizar venta exitosa

**Input:** Carrito con productos, cliente seleccionado, método pago "efectivo", click finalizar, confirmar en diálogo.

**Esperado:** Toast "Venta V-00000X registrada". Diálogo TicketSale se abre. Stock reducido.

### 11.12 Cancelar ticket

**Input:** Click "Cancelar ticket", confirmar.

**Esperado:** Carrito vacío. Toast "Ticket cancelado".

---

## Suite 12: Frontend — TicketSale (Impresión/PDF)

### 12.1 Ticket muestra datos correctos

**Esperado:** Folio, fecha, productos con cantidades y subtotales, total, método de pago visible.

### 12.2 Modo Detallado vs Agrupado

**Input:** Alternar entre tabs "Detallado" y "Agrupado".

**Esperado:** Modo detallado muestra cada línea. Modo agrupado consolida por producto.

### 12.3 Botón Imprimir

**Input:** Click "Imprimir".

**Esperado:** Diálogo de impresión del sistema operativo.

### 12.4 Botón PDF

**Input:** Click "PDF".

**Esperado:** Descarga de archivo PDF con el ticket.

### 12.5 Botón Compartir

**Input:** Click "Compartir".

**Esperado:** Web Share API (navegadores soportados) o nueva pestaña con el ticket.

---

## Suite 13: Frontend — Ventas (Historial y Cancelación)

### 13.1 Historial de ventas

**Input:** Navegar a `/ventas`.

**Esperado:** Tabla con ventas realizadas. Columnas: Folio, Fecha, Cliente, Vendedor, Pago, Total, Estado.

### 13.2 Ver detalle de venta

**Input:** Click en ojo de una venta.

**Esperado:** Dialog con datos de la venta, items, total.

### 13.3 Imprimir ticket desde historial

**Input:** Click en icono de impresión.

**Esperado:** TicketSale dialog con datos de esa venta.

### 13.4 Cancelar venta desde historial

**Input:** Click en icono de cancelación (solo ventas "completada"), confirmar.

**Esperado:** Toast "Venta {folio} cancelada. Inventario restaurado.". Estado cambia a "cancelada".

---

## Suite 14: Frontend — Compras

### 14.1 Nueva compra — seleccionar proveedor

**Input:** Navegar a `/compras`.

**Esperado:** Pestaña "Nueva compra" activa. Selector de proveedor, input de escaneo.

### 14.2 Agregar producto vía escaneo

**Input:** Escanear producto.

**Esperado:** Producto agregado al carrito de compra con precio_compra.

### 14.3 Finalizar compra

**Input:** Proveedor seleccionado, productos en carrito, método pago, click finalizar.

**Esperado:** Toast "Compra {folio} registrada. Inventario actualizado." Stock de productos incrementado.

### 14.4 Historial de compras

**Input:** Click pestaña "Historial".

**Esperado:** Tabla con compras realizadas.

### 14.5 Cancelar compra

**Input:** Cancelar compra "completada".

**Esperado:** Stock revertido. Estado "cancelada".

---

## Suite 15: Frontend — Catálogos (Productos/Clientes/Proveedores/Usuarios)

### 15.1 CRUD Productos vía UI

**Input:** Crear, editar, eliminar producto.

**Esperado:** Formulario crea/edita correctamente. Checkbox "multi_inventario" funcional. Campos de stock condicionales. Tabla se actualiza. Eliminar con confirmación.

### 15.2 CRUD Clientes vía UI

**Input:** Crear, editar, eliminar cliente.

**Esperado:** Creación/edición correcta. Eliminación con confirmación.

### 15.3 CRUD Proveedores vía UI + parser

**Input:** Crear proveedor con parser habilitado.

**Esperado:** Campos de parser visibles al activar switch. Vista previa se actualiza en vivo. Guardar persiste configuración.

### 15.4 CRUD Usuarios vía UI

**Input:** Crear usuario con rol, editar (sin email), eliminar (no auto-eliminación).

**Esperado:** Admin puede gestionar todos los usuarios.

---

## Suite 16: Frontend — Reportes

### 16.1 Pestañas de reportes

**Input:** Navegar a `/reportes`.

**Esperado:** 4 tabs funcionales: Ventas por cliente, Compras por proveedor, Inventario, Ventas por producto. Cada tab carga su API correspondiente.

### 16.2 Inventario — totales correctos

**Esperado:** Cards de resumen (total kilos, piezas, cajas) coinciden con suma de tabla.

---

## Suite 17: Pruebas de Integración y Regresión

### 17.1 Flujo completo: Compra → Venta → Cancelación

**Pasos:**
1. Crear compra de 100 kg de "Manzana Roja Premium" → stock = 200 kg
2. Verificar GET `/api/productos` refleja nuevo stock
3. Crear venta de 50 kg → stock = 150 kg
4. Cancelar venta → stock = 200 kg (restaurado)
5. Cancelar compra → stock = 100 kg (revertido)

**Esperado:** Stock consistente en cada paso.

### 17.2 Escaneo → Venta → Ticket

**Pasos:**
1. Escanear barcode en POS
2. Producto agregado con peso parseado
3. Finalizar venta
4. Ticket generado con datos correctos
5. Stock actualizado

### 17.3 Multi-inventario: producto con KG+Pz+Cj

**Input:** Producto con `multi_inventario=true`, `unidad_principal="kilos"`

**Esperado:** En POS las 3 columnas son editables. Venta con 10 kg, 5 piezas, 2 cajas descuenta correctamente.

### 17.4 Cantidad por empaque como default

**Input:** Producto con `cantidad_empaque=26` (Pollo R1), agregar manualmente en POS.

**Esperado:** Default = 26 piezas (no 1).

---

## Resumen de Casos de Prueba

| Suite | Casos | Área |
|---|---|---|
| Suite 1 | 10 | Autenticación y control de acceso |
| Suite 2 | 8 | Catálogo de productos |
| Suite 3 | 6 | Proveedores y parser de códigos |
| Suite 4 | 3 | Clientes |
| Suite 5 | 8 | Ventas (ciclo completo) |
| Suite 6 | 4 | Compras (ciclo completo) |
| Suite 7 | 2 | Dashboard |
| Suite 8 | 4 | Reportes |
| Suite 9 | 1 | Gestión de usuarios |
| Suite 10 | 5 | Frontend — Login/Navegación |
| Suite 11 | 12 | Frontend — POS |
| Suite 12 | 5 | Frontend — TicketSale |
| Suite 13 | 4 | Frontend — Ventas historial |
| Suite 14 | 5 | Frontend — Compras |
| Suite 15 | 4 | Frontend — Catálogos |
| Suite 16 | 2 | Frontend — Reportes |
| Suite 17 | 4 | Integración y regresión |
| **Total** | **87** | |

---

## Prioridades

| Prioridad | Cobertura |
|---|---|
| **P0 — Crítico** | Suites 1 (login/logout), 5 (ventas), 11 (POS escaneo + finalizar), 10 (navegación) |
| **P1 — Alto** | Suites 2 (productos CRUD), 6 (compras), 3 (proveedores parser), 13 (cancelación) |
| **P2 — Medio** | Suites 7 (dashboard), 8 (reportes), 17 (integración), 12 (ticket) |
| **P3 — Bajo** | Suites 4 (clientes), 9 (usuarios), 14-16 (catálogos frontend) |

---

## Bug Tracker Template

```
**ID:** BUG-XXX
**Suite:** [1-17]
**Severidad:** [Crítico/Alto/Medio/Bajo]
**Descripción:** [Qué pasa]
**Pasos:**
1. [Paso 1]
2. [Paso 2]
**Actual:** [Qué ocurre]
**Esperado:** [Qué debería ocurrir]
**Endpoint/Frontend:** [URL o ruta]
**Payload:** [JSON relevante]
**Response:** [Respuesta actual]
```

# INSTALL — Guía Windows + XAMPP

Esta guía está enfocada en **Windows** usando **XAMPP** (Apache + MariaDB + PHP) como entorno local. Si prefieres Docker, ve al `README.md` (sección Opción A).

---

## 1. Descargar e instalar XAMPP

1. Descarga XAMPP desde **https://www.apachefriends.org/download.html**
   - Recomendado: **XAMPP 8.2.x** (incluye PHP 8.2 + MariaDB 10.x + Apache 2.4)
2. Ejecuta el instalador (`xampp-windows-x64-8.2.x-installer.exe`).
3. En la pantalla de componentes asegúrate de marcar:
   - ✅ Apache
   - ✅ MySQL (en realidad MariaDB)
   - ✅ PHP
   - ✅ phpMyAdmin
   - ✅ Perl (opcional)
4. Instala en la ruta por defecto: `C:\xampp`.

> ⚠️ Si Windows pide permisos de Firewall, permite acceso a **Apache** y **mysqld**.

---

## 2. Iniciar Apache y MySQL

1. Abre **XAMPP Control Panel** (Inicio → XAMPP → XAMPP Control Panel, o `C:\xampp\xampp-control.exe`).
2. Click en **Start** junto a:
   - **Apache** → debe quedar en verde
   - **MySQL** → debe quedar en verde

> Si Apache falla con "Port 80 in use", abre `C:\xampp\apache\conf\httpd.conf`, busca `Listen 80` y cámbialo a `Listen 8080`. Luego edita `Listen 443` → `Listen 8443` si también falla.

> Si MySQL falla con "Port 3306 in use", abre `C:\xampp\mysql\bin\my.ini`, busca `port = 3306` (en `[mysqld]` y `[client]`) y cámbialo a `3307`.

---

## 3. Crear la base de datos con phpMyAdmin

1. En el control panel, click en **Admin** junto a MySQL → abre phpMyAdmin (http://localhost/phpmyadmin).
2. Click en la pestaña **SQL** (arriba a la izquierda).
3. Pega el contenido de `implementacion\database\01_schema.sql` y presiona **Continuar**.

   > El schema crea la BD `ventaspos` automáticamente con `CREATE DATABASE` — pero si tu `01_schema.sql` no tiene esa línea, primero ejecuta:
   > ```sql
   > CREATE DATABASE ventaspos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   > USE ventaspos;
   > ```
   > Y después pega `01_schema.sql`.

4. En la barra lateral, selecciona la base **ventaspos**.
5. Click en **SQL** otra vez y pega el contenido de `02_seed.sql`. Continuar.
6. Verifica: tab **Estructura** debe mostrar 11 tablas, y `productos` debe tener 5 filas.

### Atajo por línea de comandos (CMD)

```cmd
cd C:\xampp\mysql\bin
mysql -u root -e "CREATE DATABASE IF NOT EXISTS ventaspos CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
mysql -u root ventaspos < C:\ruta\a\implementacion\database\01_schema.sql
mysql -u root ventaspos < C:\ruta\a\implementacion\database\02_seed.sql
```

(XAMPP por defecto deja `root` sin contraseña, por eso no usa `-p`).

---

## 4. Copiar el backend a `htdocs`

1. Copia la carpeta `implementacion\backend` completa a:
   ```
   C:\xampp\htdocs\ventaspos
   ```
   La estructura resultante debe quedar así:
   ```
   C:\xampp\htdocs\ventaspos\
       api\
       lib\
       public\
           index.php
           .htaccess
       config.example.php
   ```

2. Crea `config.php` desde el ejemplo:
   ```cmd
   cd C:\xampp\htdocs\ventaspos
   copy config.example.php config.php
   ```

3. Abre `C:\xampp\htdocs\ventaspos\config.php` con un editor (Notepad++/VS Code) y verifica los valores. Para XAMPP por defecto:
   ```php
   'db' => [
       'host'     => '127.0.0.1',
       'port'     => 3306,           // o 3307 si lo cambiaste
       'database' => 'ventaspos',
       'user'     => 'root',
       'password' => '',             // XAMPP root sin password por defecto
       'charset'  => 'utf8mb4',
   ],
   'frontend_url'    => 'http://localhost:3000',
   'cookie_secure'   => false,
   'cookie_samesite' => 'Lax',
   ```

---

## 5. Configurar Apache para que sirva el backend desde `/ventaspos`

Apache de XAMPP automáticamente sirve `htdocs/`. El backend quedará accesible en:

**http://localhost/ventaspos/public/api/**

> Para que las URLs sean `http://localhost:8080/api/` (sin `/ventaspos/public`) hay dos opciones:

### Opción A — Acceder con la URL larga (más simple, sin cambios)

Usa directamente: `http://localhost/ventaspos/public/api/...` y configura el frontend con esa URL (ver paso 7).

### Opción B — Apuntar un VirtualHost al puerto 8080

1. Abre `C:\xampp\apache\conf\httpd.conf` y descomenta:
   ```apache
   Include conf/extra/httpd-vhosts.conf
   ```

2. Edita `C:\xampp\apache\conf\extra\httpd-vhosts.conf` y agrega al final:
   ```apache
   Listen 8080
   <VirtualHost *:8080>
       DocumentRoot "C:/xampp/htdocs/ventaspos/public"
       ServerName localhost

       <Directory "C:/xampp/htdocs/ventaspos/public">
           Options Indexes FollowSymLinks
           AllowOverride All
           Require all granted
       </Directory>
   </VirtualHost>
   ```

3. Reinicia Apache desde XAMPP Control Panel (Stop → Start).

4. Prueba: abre **http://localhost:8080/api/** → debe responder
   ```json
   {"service":"VentasPOS API (PHP)","ok":true}
   ```

> Si abre la página de XAMPP, revisa que `mod_rewrite` esté activo: en `httpd.conf` debe existir la línea `LoadModule rewrite_module modules/mod_rewrite.so` SIN `#` al inicio.

---

## 6. Instalar Node.js + Yarn (no incluidos en XAMPP)

1. Descarga **Node.js LTS** (20+) desde **https://nodejs.org** y ejecuta el instalador.
2. Abre una **CMD nueva** (para refrescar PATH) y verifica:
   ```cmd
   node -v
   npm -v
   ```
3. Instala Yarn globalmente:
   ```cmd
   npm install -g yarn
   yarn -v
   ```

---

## 7. Configurar y arrancar el frontend

1. Copia la carpeta `implementacion\frontend` a cualquier ruta (no tiene que estar dentro de `htdocs`). Ejemplo: `C:\proyectos\ventaspos-frontend\`.

2. Crea el archivo `.env`:
   ```cmd
   cd C:\proyectos\ventaspos-frontend
   copy .env.example .env
   ```

3. Edita `.env` con el `REACT_APP_BACKEND_URL` correcto:

   - **Si usaste Opción A** del paso 5:
     ```
     REACT_APP_BACKEND_URL=http://localhost/ventaspos/public
     ```
   - **Si usaste Opción B (VirtualHost en 8080)**:
     ```
     REACT_APP_BACKEND_URL=http://localhost:8080
     ```

4. Instala dependencias y arranca:
   ```cmd
   yarn install
   yarn start
   ```
   Tarda 1-3 minutos la primera vez (descarga ~400 MB en `node_modules`).

5. El navegador abre **http://localhost:3000** automáticamente.

---

## 8. Login

| Email | Password | Rol |
|---|---|---|
| `admin@ventaspos.com` | `Admin123!` | admin |
| `vendedor@ventaspos.com` | `Vendedor123!` | vendedor |
| `almacen@ventaspos.com` | `Almacen123!` | almacenista |

> Estos usuarios se crean automáticamente la **primera vez** que el backend recibe un request (el archivo `lib/db.php` los inserta si la tabla `users` está vacía).

---

## 9. Probar el flujo end-to-end

1. **Dashboard** → ver tarjetas de stats (los productos demo aparecen).
2. **Punto de Venta**:
   - Selecciona el proveedor **Empacadora Don Pedro** en el dropdown (parser de barcode activo).
   - En el campo de escaneo, captura `0090010202127560017` y presiona **Agregar**.
   - El sistema reconoce código `0900` (Manzana Roja Premium) y agrega 27.060 kg.
   - **Cobrar y finalizar** → aparece el ticket 80mm con opciones Imprimir / PDF / Compartir.
3. **Reportes** → la venta se ve reflejada en *Ventas por cliente* y *Ventas por producto*. El stock de Manzana Roja bajó de 100 → 72.940 kg.

---

## Troubleshooting (Windows + XAMPP)

### Apache no arranca: `Port 80 in use`
Causa típica: IIS, Skype antiguo o World Wide Web Publishing Service.
- **Cambia el puerto** de Apache (paso 2) a 8080.
- O **detén el servicio** que ocupa el 80: en CMD admin ejecuta:
  ```cmd
  net stop "World Wide Web Publishing Service"
  ```

### MySQL no arranca: `Table 'mysql.user' doesn't exist`
Borra el directorio `C:\xampp\mysql\data` y reinicia. ⚠️ Pierdes todas las bases existentes; vuelve a importar `01_schema.sql` + `02_seed.sql`.

### `mod_rewrite` no funciona / 404 en todas las rutas
1. En `C:\xampp\apache\conf\httpd.conf` busca `LoadModule rewrite_module` y quita `#` al inicio si lo tiene.
2. Asegúrate que tu `<Directory>` tenga `AllowOverride All`.
3. Reinicia Apache.

### El frontend muestra "Network Error" al hacer login
Abre DevTools del navegador (F12) → Network → click en la petición fallida → revisa la URL.
- Si va a `http://localhost:3000/api/...` → falta `REACT_APP_BACKEND_URL` en `.env`. Reinicia `yarn start` después de editarlo.
- Si va a otra cosa → revisa que escribiste correctamente la URL en `.env`.

### Cookies no persisten / login funciona pero `/api/auth/me` da 401
- Verifica `cookie_secure: false` y `cookie_samesite: 'Lax'` en `config.php` (necesario para HTTP localhost).
- Verifica que `frontend_url` en `config.php` coincida EXACTO con la URL del frontend (incluido protocolo y puerto).

### CORS error
La URL de `frontend_url` en `config.php` debe ser EXACTA: `http://localhost:3000` (sin slash final).

### `PDOException: could not find driver`
Falta la extensión `pdo_mysql`. En `C:\xampp\php\php.ini` busca `;extension=pdo_mysql` y quita el `;`. Reinicia Apache.

### `PDOException: Access denied for user 'root'@'localhost'`
Tu MariaDB tiene contraseña. Edita `C:\xampp\htdocs\ventaspos\config.php` → `'password' => 'tu_pwd'`.

---

## Resumen de URLs

| Recurso | URL |
|---|---|
| Frontend | http://localhost:3000 |
| Backend (Opción A) | http://localhost/ventaspos/public/api/ |
| Backend (Opción B) | http://localhost:8080/api/ |
| phpMyAdmin | http://localhost/phpmyadmin |
| MariaDB CLI | `C:\xampp\mysql\bin\mysql -u root ventaspos` |

---

## Estructura final esperada

```
C:\xampp\htdocs\ventaspos\          ← backend (servido por Apache de XAMPP)
    api\
    lib\
    public\
        index.php
        .htaccess
    config.php
    config.example.php

C:\proyectos\ventaspos-frontend\    ← frontend (servido por yarn start)
    src\
    package.json
    .env

(BD `ventaspos` en MariaDB con 11 tablas y datos demo)
```

¡Listo! Ya tienes VentasPOS corriendo en Windows con XAMPP.

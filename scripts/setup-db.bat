@echo off
REM ============================================================
REM setup-db.bat — Crea la base de datos VentasPOS (Windows)
REM ============================================================
setlocal

if "%DB_NAME%"==""  set DB_NAME=ventaspos
if "%DB_USER%"==""  set DB_USER=root
if "%DB_HOST%"==""  set DB_HOST=127.0.0.1
if "%DB_PORT%"==""  set DB_PORT=3306

set ROOT=%~dp0..
set DB_DIR=%ROOT%\database

where mysql >nul 2>nul
if errorlevel 1 (
    echo ERROR: mysql client no encontrado en PATH. Agrega MySQL bin\ a PATH.
    exit /b 1
)

echo ^>^> Creando base de datos %DB_NAME% (si no existe)…
mysql -u %DB_USER% -p -h %DB_HOST% -P %DB_PORT% -e "CREATE DATABASE IF NOT EXISTS %DB_NAME% CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
if errorlevel 1 exit /b 1

echo ^>^> Cargando 01_schema.sql…
mysql -u %DB_USER% -p -h %DB_HOST% -P %DB_PORT% %DB_NAME% < "%DB_DIR%\01_schema.sql"
if errorlevel 1 exit /b 1

echo ^>^> Cargando 02_seed.sql…
mysql -u %DB_USER% -p -h %DB_HOST% -P %DB_PORT% %DB_NAME% < "%DB_DIR%\02_seed.sql"
if errorlevel 1 exit /b 1

echo.
echo Listo. Base de datos %DB_NAME% creada con datos demo.
endlocal

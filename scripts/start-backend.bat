@echo off
REM ============================================================
REM start-backend.bat — Levanta el backend PHP en 127.0.0.1:8080
REM ============================================================
setlocal
if "%PORT%"=="" set PORT=8080
if "%HOST%"=="" set HOST=127.0.0.1

set ROOT=%~dp0..
set BACKEND=%ROOT%\backend

where php >nul 2>nul
if errorlevel 1 (
    echo ERROR: php no encontrado en PATH. Instala PHP 8.1+ y agrega a PATH.
    exit /b 1
)

if not exist "%BACKEND%\config.php" (
    echo ^>^> No existe config.php — copiando desde config.example.php
    copy "%BACKEND%\config.example.php" "%BACKEND%\config.php" >nul
    echo    Edita %BACKEND%\config.php para ajustar credenciales de MySQL.
)

cd /d "%BACKEND%\public"
echo ^>^> Servidor PHP en http://%HOST%:%PORT%  (Ctrl+C para detener)
php -S %HOST%:%PORT% index.php
endlocal

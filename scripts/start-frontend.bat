@echo off
REM ============================================================
REM start-frontend.bat — Instala dependencias y arranca React (Windows)
REM ============================================================
setlocal

set ROOT=%~dp0..
set FRONT=%ROOT%\frontend

where yarn >nul 2>nul
if errorlevel 1 (
    echo ERROR: yarn no encontrado. Instala con: npm install -g yarn
    exit /b 1
)

cd /d "%FRONT%"

if not exist ".env" (
    copy ".env.example" ".env" >nul
    echo ^>^> .env creado desde .env.example
)

if not exist "node_modules" (
    echo ^>^> Instalando dependencias (yarn install)…
    call yarn install
    if errorlevel 1 exit /b 1
)

echo ^>^> Frontend en http://localhost:3000  (Ctrl+C para detener)
call yarn start
endlocal

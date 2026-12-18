@echo off
cd /d "%~dp0"
where node >nul 2>&1
if errorlevel 1 (
  echo Instala Node.js 24 o superior y vuelve a intentarlo.
  pause
  exit /b 1
)
echo Abre http://localhost:3000 en tu navegador cuando el servidor termine de iniciar.
echo Pulsa Ctrl+C para detener GymPro.
node --env-file-if-exists=.env server.js
pause

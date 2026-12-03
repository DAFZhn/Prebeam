@echo off
setlocal
cd /d "%~dp0prebeam-aashto-v3"
where node >nul 2>nul || (echo Instale Node.js 24 o posterior para abrir PreBeam. & pause & exit /b 1)
if not exist "dist\bridge-deck\index.html" (
  call npm ci || (pause & exit /b 1)
  call npm run build || (pause & exit /b 1)
)
node portal/server.mjs
pause
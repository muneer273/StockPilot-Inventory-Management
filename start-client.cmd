@echo off
cd /d "%~dp0client"
if not exist "node_modules\.bin\vite.cmd" call npm ci --include=dev
if errorlevel 1 (pause & exit /b 1)
call npm run dev
pause

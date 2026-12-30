@echo off
cd /d "%~dp0"
where node >nul 2>&1 || (echo Install Node.js 24 first.& pause & exit /b 1)
node -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)" || (echo Node.js 24 or newer is required.& pause & exit /b 1)
if not exist "client\dist\index.html" (
  call npm run build || (pause & exit /b 1)
)
echo Open http://localhost:5096 after the server starts.
echo Keep this window open while using StockPilot.
node server\index.mjs
pause

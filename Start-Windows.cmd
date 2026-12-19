@echo off
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 24 LTS first. & pause & exit /b 1)
if not exist node_modules call npm ci
if errorlevel 1 goto failed
call npm run build
if errorlevel 1 goto failed
start "" /b cmd /c "timeout /t 3 >nul & start http://127.0.0.1:3000"
node --env-file-if-exists=.env server/index.ts
:failed
pause

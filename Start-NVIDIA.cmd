@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul || (echo Install Node.js 24 LTS first. & pause & exit /b 1)
if not exist node_modules call npm ci
if errorlevel 1 goto failed
call npm run build
if errorlevel 1 goto failed
echo Use a fresh NVIDIA Build key. This session will send a test draft request.
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $secret=Read-Host 'NVIDIA key (hidden)' -AsSecureString; if($secret.Length -eq 0){exit 1}; try{$env:NVIDIA_API_KEY=[System.Net.NetworkCredential]::new('', $secret).Password.Trim(); node server/check-nvidia.ts; if($LASTEXITCODE -ne 0){exit 1}; Write-Host 'Open http://127.0.0.1:3000 in your browser'; node server/index.ts} finally{Remove-Item Env:NVIDIA_API_KEY -ErrorAction SilentlyContinue; $secret.Dispose()}"
:failed
pause

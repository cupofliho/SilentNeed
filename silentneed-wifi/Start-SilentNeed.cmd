@echo off
cd /d "%~dp0"
where.exe npm.cmd >nul 2>nul
if errorlevel 1 (
  echo Install Node.js LTS and reopen this file.
  pause
  exit /b 1
)
if not exist node_modules\.bin\next.cmd (
  call npm.cmd ci --bin-links
  if errorlevel 1 (
    echo Dependency installation failed.
    pause
    exit /b 1
  )
)
echo Use a trusted private Wi-Fi network or hotspot. Open the Phone link on both phones.
echo If Windows prompts, allow access on Private networks only.
call npm.cmd run demo:share
pause

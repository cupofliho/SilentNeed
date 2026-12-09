@echo off
setlocal
cd /d "%~dp0"
if not exist ".env" (
  echo The .env file is missing. Use the private ZIP or copy your existing .env here.
  pause
  exit /b 1
)
docker info >nul 2>&1
if errorlevel 1 (
  echo Open Docker Desktop and wait for the engine to start, then try again.
  pause
  exit /b 1
)
docker compose version >nul 2>&1
if errorlevel 1 (
  echo Docker Compose is missing. Install or update Docker Desktop, then try again.
  pause
  exit /b 1
)
echo.
echo Once the server is ready, open http://localhost:3000 on this PC.
echo For iPhone, use this PC's Wi-Fi IPv4 address with :3000 on the same trusted Wi-Fi.
echo If port 3000 is in use, close the old SilentNeed server first.
echo Press Ctrl+C to stop. Reports and photos are kept in .silentneed-data.
echo.
docker compose up --build
if errorlevel 1 pause

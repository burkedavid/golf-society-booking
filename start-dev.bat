@echo off
rem Start the Golf Society dev environment:
rem   - PostgreSQL in WSL Docker (port 5434)
rem   - Next.js natively on Windows (fast compiles + working hot reload)
rem Run this from PowerShell or CMD. Ctrl+C stops the dev server
rem (the DB keeps running - use stop-dev.bat to stop it too).

cd /d "%~dp0"

echo Starting Golf Society DB (Docker in WSL)...
wsl -e docker compose -f docker-compose.test.yml up -d
if errorlevel 1 (
  echo Failed to start the database container - is WSL/Docker running?
  exit /b 1
)

echo Waiting for DB to be healthy...
:waitloop
wsl -e docker exec golf-society-test-db pg_isready -U postgres -q >nul 2>&1
if errorlevel 1 (
  timeout /t 1 /nobreak >nul
  goto waitloop
)
echo DB ready on localhost:5434

echo Starting Next.js on http://localhost:3000 ...
npm run dev

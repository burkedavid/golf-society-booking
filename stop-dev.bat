@echo off
rem Stop the Golf Society dev environment (DB container).
rem The Next.js dev server is stopped with Ctrl+C in its own window.

cd /d "%~dp0"

echo Stopping DB container...
wsl -e docker stop golf-society-test-db

echo Done. 
w
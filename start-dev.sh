#!/bin/bash
set -e

PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"

echo "Starting Golf Society DB..."
docker compose -f docker-compose.test.yml up -d

echo "Waiting for DB to be healthy..."
until docker exec golf-society-test-db pg_isready -U postgres -q 2>/dev/null; do
  sleep 1
done
echo "DB ready."

echo "Starting Next.js on http://localhost:3001 ..."
nohup npm run dev -- --port 3001 > /tmp/golf-dev.log 2>&1 &
echo $! > /tmp/golf-dev.pid

sleep 6
if curl -s -o /dev/null -w "%{http_code}" http://localhost:3001 | grep -q "200"; then
  echo "App running at http://localhost:3001"
else
  echo "App may still be compiling — check /tmp/golf-dev.log"
fi

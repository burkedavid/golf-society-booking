#!/bin/bash
PROJECT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$PROJECT_DIR"

echo "Stopping Next.js..."
if [ -f /tmp/golf-dev.pid ]; then
  kill "$(cat /tmp/golf-dev.pid)" 2>/dev/null && rm /tmp/golf-dev.pid
fi
fuser -k 3001/tcp 2>/dev/null || true

echo "Stopping DB..."
docker stop golf-society-test-db 2>/dev/null || true

echo "Done."

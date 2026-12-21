#!/bin/sh
set -eu
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
cd "$(dirname "$0")"
./scripts/start
url="http://127.0.0.1:${GRAFANA_PORT:-3233}"
for i in $(seq 1 50); do
  if curl -fs "$url/api/health" >/dev/null; then open "$url/d/kayit-nabzi/"; exit 0; fi
  sleep 1
done
echo 'Grafana beklenenden uzun sürede açıldı. ./scripts/compose ps ile durumu kontrol edin.'
exit 1

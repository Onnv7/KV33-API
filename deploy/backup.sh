#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p backups
docker compose -f docker-compose.prod.yml exec -T mysql sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --routines --triggers --databases "$MYSQL_DATABASE"' | gzip > "backups/kv33-$(date +%Y%m%d-%H%M%S).sql.gz"
find backups -name 'kv33-*.sql.gz' -mtime +30 -delete

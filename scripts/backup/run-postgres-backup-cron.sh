#!/bin/sh
set -eu

CRON_EXPR="${POSTGRES_BACKUP_CRON:-0 2 * * *}"
CRON_FILE="/etc/crontabs/root"

echo "${CRON_EXPR} sh /scripts/backup-postgres.sh >> /var/log/postgres-backup.log 2>&1" > "$CRON_FILE"
chmod 0600 "$CRON_FILE"
touch /var/log/postgres-backup.log

echo "[postgres-backup] Programado con cron '${CRON_EXPR}' (TZ=${TZ:-UTC})."
if [ "${BACKUP_ON_START:-false}" = "true" ]; then
	sh /scripts/backup-postgres.sh || echo "[postgres-backup] ERROR en backup inicial" >&2
fi

exec crond -f -l 6

#!/bin/sh
set -eu

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=scripts/backup/retention.sh
. "${SCRIPT_DIR}/retention.sh"

MONGO_TARGET_HOST="${BACKUP_MONGOHOST:-mongo}"
MONGO_TARGET_PORT="${BACKUP_MONGOPORT:-27017}"
MONGO_TARGET_USER="${MONGO_USER:-root}"
MONGO_TARGET_PASS="${MONGO_PASSWORD:-}"
MONGO_TARGET_DB="${MONGO_DB:-prod}"
MONGO_AUTH_DB="${MONGO_AUTH_DB:-admin}"

BACKUP_ROOT="${BACKUP_DIR:-/backups}"
RETENTION_DAILY_DAYS="${RETENTION_DAILY_DAYS:-14}"
RETENTION_WEEKLY_DAYS="${RETENTION_WEEKLY_DAYS:-35}"
RETENTION_MONTHLY_DAYS="${RETENTION_MONTHLY_DAYS:-180}"

TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
MONGO_DAILY_DIR="${BACKUP_ROOT}/mongo/daily"
mkdir -p "$MONGO_DAILY_DIR"

ARCHIVE_TMP="${MONGO_DAILY_DIR}/.mongo_${MONGO_TARGET_DB}_${TIMESTAMP}.archive.gz.tmp"
ARCHIVE_FILE="${MONGO_DAILY_DIR}/mongo_${MONGO_TARGET_DB}_${TIMESTAMP}.archive.gz"

echo "[backup-mongo] Iniciando mongodump de '${MONGO_TARGET_DB}' en ${MONGO_TARGET_HOST}:${MONGO_TARGET_PORT}..."
if [ -n "$MONGO_TARGET_PASS" ]; then
	mongodump \
		--host "$MONGO_TARGET_HOST" \
		--port "$MONGO_TARGET_PORT" \
		--username "$MONGO_TARGET_USER" \
		--password "$MONGO_TARGET_PASS" \
		--authenticationDatabase "$MONGO_AUTH_DB" \
		--db "$MONGO_TARGET_DB" \
		--archive="$ARCHIVE_TMP" \
		--gzip
else
	mongodump \
		--host "$MONGO_TARGET_HOST" \
		--port "$MONGO_TARGET_PORT" \
		--db "$MONGO_TARGET_DB" \
		--archive="$ARCHIVE_TMP" \
		--gzip
fi

gzip -t "$ARCHIVE_TMP"
mv -f "$ARCHIVE_TMP" "$ARCHIVE_FILE"
echo "[backup-mongo] Backup MongoDB verificado: ${ARCHIVE_FILE}"

apply_gfs_retention \
	"$ARCHIVE_FILE" \
	"${BACKUP_ROOT}/mongo" \
	"$RETENTION_DAILY_DAYS" \
	"$RETENTION_WEEKLY_DAYS" \
	"$RETENTION_MONTHLY_DAYS"

#!/bin/sh
set -eu

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
# shellcheck source=scripts/backup/retention.sh
. "${SCRIPT_DIR}/retention.sh"

PGHOST="${BACKUP_PGHOST:-postgres}"
PGPORT="${BACKUP_PGPORT:-5432}"
PGUSER="${POSTGRES_USER:-postgres}"
PGDATABASE="${POSTGRES_DB:-inventoryApp_Prod}"
export PGPASSWORD="${POSTGRES_PASSWORD:-}"

BACKUP_ROOT="${BACKUP_DIR:-/backups}"
UPLOAD_SOURCE_DIR="${UPLOAD_SOURCE_DIR:-/uploads}"
RETENTION_DAILY_DAYS="${RETENTION_DAILY_DAYS:-14}"
RETENTION_WEEKLY_DAYS="${RETENTION_WEEKLY_DAYS:-35}"
RETENTION_MONTHLY_DAYS="${RETENTION_MONTHLY_DAYS:-180}"

TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
PG_DAILY_DIR="${BACKUP_ROOT}/postgres/daily"
UPLOADS_DAILY_DIR="${BACKUP_ROOT}/uploads/daily"
mkdir -p "$PG_DAILY_DIR" "$UPLOADS_DAILY_DIR"

PG_DUMP_TMP="${PG_DAILY_DIR}/.postgres_${PGDATABASE}_${TIMESTAMP}.dump.tmp"
PG_DUMP_FILE="${PG_DAILY_DIR}/postgres_${PGDATABASE}_${TIMESTAMP}.dump"

echo "[backup-postgres] Iniciando pg_dump de '${PGDATABASE}' en ${PGHOST}:${PGPORT}..."
pg_dump \
	-h "$PGHOST" \
	-p "$PGPORT" \
	-U "$PGUSER" \
	-d "$PGDATABASE" \
	-Fc \
	--no-owner \
	--no-privileges \
	-f "$PG_DUMP_TMP"

echo "[backup-postgres] Verificando integridad del dump con pg_restore --list..."
pg_restore --list "$PG_DUMP_TMP" > /dev/null
mv -f "$PG_DUMP_TMP" "$PG_DUMP_FILE"
echo "[backup-postgres] Dump PostgreSQL verificado: ${PG_DUMP_FILE}"

apply_gfs_retention \
	"$PG_DUMP_FILE" \
	"${BACKUP_ROOT}/postgres" \
	"$RETENTION_DAILY_DAYS" \
	"$RETENTION_WEEKLY_DAYS" \
	"$RETENTION_MONTHLY_DAYS"

if [ -d "$UPLOAD_SOURCE_DIR" ]; then
	UPLOADS_TMP="${UPLOADS_DAILY_DIR}/.uploads_${TIMESTAMP}.tar.gz.tmp"
	UPLOADS_FILE="${UPLOADS_DAILY_DIR}/uploads_${TIMESTAMP}.tar.gz"
	echo "[backup-postgres] Respaldando archivos adjuntos (${UPLOAD_SOURCE_DIR})..."
	tar -czf "$UPLOADS_TMP" -C "$UPLOAD_SOURCE_DIR" .
	tar -tzf "$UPLOADS_TMP" > /dev/null
	mv -f "$UPLOADS_TMP" "$UPLOADS_FILE"
	echo "[backup-postgres] Respaldo de uploads verificado: ${UPLOADS_FILE}"

	apply_gfs_retention \
		"$UPLOADS_FILE" \
		"${BACKUP_ROOT}/uploads" \
		"$RETENTION_DAILY_DAYS" \
		"$RETENTION_WEEKLY_DAYS" \
		"$RETENTION_MONTHLY_DAYS"
fi

#!/bin/sh
set -eu

if [ "$#" -lt 1 ]; then
	echo "Uso: $0 <ruta_al_archivo.archive.gz> [bd_destino]" >&2
	exit 1
fi

ARCHIVE_FILE="$1"
SOURCE_DB="${MONGO_DB:-prod}"
TARGET_DB="${2:-${SOURCE_DB}_restore_test}"
MONGO_TARGET_HOST="${BACKUP_MONGOHOST:-mongo}"
MONGO_TARGET_PORT="${BACKUP_MONGOPORT:-27017}"
MONGO_TARGET_USER="${MONGO_USER:-root}"
MONGO_TARGET_PASS="${MONGO_PASSWORD:-}"
MONGO_AUTH_DB="${MONGO_AUTH_DB:-admin}"

if [ ! -f "$ARCHIVE_FILE" ]; then
	echo "Error: no existe el archivo '${ARCHIVE_FILE}'." >&2
	exit 1
fi

echo "[restore-mongo] Verificando compresión gzip..."
gzip -t "$ARCHIVE_FILE"

echo "[restore-mongo] Restaurando '${SOURCE_DB}.*' -> '${TARGET_DB}.*' en ${MONGO_TARGET_HOST}:${MONGO_TARGET_PORT}..."
if [ -n "$MONGO_TARGET_PASS" ]; then
	mongorestore \
		--host "$MONGO_TARGET_HOST" \
		--port "$MONGO_TARGET_PORT" \
		--username "$MONGO_TARGET_USER" \
		--password "$MONGO_TARGET_PASS" \
		--authenticationDatabase "$MONGO_AUTH_DB" \
		--archive="$ARCHIVE_FILE" \
		--gzip \
		--nsFrom="${SOURCE_DB}.*" \
		--nsTo="${TARGET_DB}.*" \
		--drop
else
	mongorestore \
		--host "$MONGO_TARGET_HOST" \
		--port "$MONGO_TARGET_PORT" \
		--archive="$ARCHIVE_FILE" \
		--gzip \
		--nsFrom="${SOURCE_DB}.*" \
		--nsTo="${TARGET_DB}.*" \
		--drop
fi

echo "[restore-mongo] Restauración finalizada en '${TARGET_DB}'."

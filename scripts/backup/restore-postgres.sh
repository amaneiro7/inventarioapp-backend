#!/bin/sh
set -eu

if [ "$#" -lt 1 ]; then
	echo "Uso: $0 <ruta_al_archivo.dump> [nombre_bd_destino]" >&2
	echo "Ejemplo seguro (BD temporal): $0 /backups/postgres/daily/postgres_inventoryApp_Prod_20261224_020000.dump inventory_restore_test" >&2
	exit 1
fi

DUMP_FILE="$1"
TARGET_DB="${2:-inventory_restore_test}"
PGHOST="${BACKUP_PGHOST:-postgres}"
PGPORT="${BACKUP_PGPORT:-5432}"
PGUSER="${POSTGRES_USER:-postgres}"
PROD_DB="${POSTGRES_DB:-inventoryApp_Prod}"
export PGPASSWORD="${POSTGRES_PASSWORD:-}"

if [ ! -f "$DUMP_FILE" ]; then
	echo "Error: no existe el archivo de respaldo '${DUMP_FILE}'." >&2
	exit 1
fi

if [ "$TARGET_DB" = "$PROD_DB" ] && [ "${ALLOW_PROD_OVERWRITE:-false}" != "true" ]; then
	echo "Bloqueado por seguridad: para sobreescribir '${PROD_DB}' exporta ALLOW_PROD_OVERWRITE=true." >&2
	exit 1
fi

echo "[restore-postgres] Verificando integridad del archivo '${DUMP_FILE}'..."
pg_restore --list "$DUMP_FILE" > /dev/null

echo "[restore-postgres] Recreando base de datos '${TARGET_DB}' en ${PGHOST}:${PGPORT}..."
psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -v ON_ERROR_STOP=1 -c "DROP DATABASE IF EXISTS \"${TARGET_DB}\";"
psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE \"${TARGET_DB}\";"

echo "[restore-postgres] Restaurando datos en '${TARGET_DB}'..."
pg_restore \
	-h "$PGHOST" \
	-p "$PGPORT" \
	-U "$PGUSER" \
	-d "$TARGET_DB" \
	--no-owner \
	--no-privileges \
	"$DUMP_FILE"

TABLE_COUNT="$(psql -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" -d "$TARGET_DB" -t -A -c "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = 'public';")"
echo "[restore-postgres] Restauración completada en '${TARGET_DB}'. Tablas restauradas en public: ${TABLE_COUNT}"

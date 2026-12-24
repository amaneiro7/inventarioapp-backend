#!/bin/sh
set -eu

TARGET_HHMM="${MONGO_BACKUP_TIME:-02:15}"
LAST_RUN_DATE=""
RUNNING=1

trap 'RUNNING=0' TERM INT

echo "[mongo-backup] Programado diariamente a las ${TARGET_HHMM} (TZ=${TZ:-UTC})."
if [ "${BACKUP_ON_START:-false}" = "true" ]; then
	sh /scripts/backup-mongo.sh || echo "[mongo-backup] ERROR en backup inicial" >&2
	LAST_RUN_DATE="$(date +%Y-%m-%d)"
fi

while [ "$RUNNING" -eq 1 ]; do
	NOW_HHMM="$(date +%H:%M)"
	TODAY="$(date +%Y-%m-%d)"

	if [ "$NOW_HHMM" = "$TARGET_HHMM" ] && [ "$LAST_RUN_DATE" != "$TODAY" ]; then
		sh /scripts/backup-mongo.sh || echo "[mongo-backup] ERROR ejecutando backup diario" >&2
		LAST_RUN_DATE="$TODAY"
	fi

	sleep 20
done

echo "[mongo-backup] Señal de apagado recibida. Saliendo limpiamente."

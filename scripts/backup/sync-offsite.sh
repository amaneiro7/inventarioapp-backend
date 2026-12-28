#!/usr/bin/env sh
# Sincronización externa segura de respaldos (3-2-1) usando rsync sobre SSH.
# Soporta dos modos:
#   - PULL (recomendado contra ransomware): ejecutar DESDE el servidor/NAS destino
#     jalando con un usuario de solo lectura sobre ./backups en srvdocker.
#       SOURCE_DIR="backup_ro@srvdocker:/ruta/inventario/backend/backups/" \
#       TARGET_DEST="/mnt/nas/inventario-backups/" \
#       SSH_KEY="/root/.ssh/id_ed25519_inventory_backup" \
#       sh /scripts/sync-offsite.sh
#   - PUSH: ejecutar DESDE srvdocker hacia un servidor/NAS remoto o ruta montada.
#       SOURCE_DIR="/ruta/inventario/backend/backups/" \
#       TARGET_DEST="backup_user@nas-host:/volume1/backups/inventario/" \
#       SSH_KEY="/home/usuario/.ssh/id_ed25519_inventory_backup" \
#       sh /scripts/sync-offsite.sh

set -eu

SOURCE_DIR="${SOURCE_DIR:?Debe definir SOURCE_DIR (ej. backup_ro@srvdocker:/ruta/backups/ o /ruta/backups/)}"
TARGET_DEST="${TARGET_DEST:?Debe definir TARGET_DEST (ej. /mnt/nas/inventario-backups/ o user@nas:/ruta/)}"
SSH_KEY="${SSH_KEY:-}"
SSH_PORT="${SSH_PORT:-22}"
LOG_FILE="${LOG_FILE:-./sync-offsite.log}"

timestamp() {
	date '+%Y-%m-%d %H:%M:%S'
}

log() {
	printf '[%s] %s\n' "$(timestamp)" "$1" | tee -a "$LOG_FILE"
}

if ! command -v rsync >/dev/null 2>&1; then
	log "ERROR: rsync no está instalado."
	exit 1
fi

log "Iniciando sincronización externa: ${SOURCE_DIR} -> ${TARGET_DEST}"

RSYNC_RSH="ssh -p ${SSH_PORT} -o BatchMode=yes -o StrictHostKeyChecking=accept-new"
if [ -n "$SSH_KEY" ]; then
	RSYNC_RSH="${RSYNC_RSH} -i ${SSH_KEY}"
fi

case "${SOURCE_DIR}${TARGET_DEST}" in
	*:*)
		rsync -avz --partial --delete-delay -e "$RSYNC_RSH" "$SOURCE_DIR" "$TARGET_DEST" >>"$LOG_FILE" 2>&1
		;;
	*)
		mkdir -p "$TARGET_DEST"
		rsync -av --partial --delete-delay "$SOURCE_DIR" "$TARGET_DEST" >>"$LOG_FILE" 2>&1
		;;
esac

log "Sincronización externa completada correctamente."

# Respaldos Automáticos y Restauración (PostgreSQL, MongoDB y Uploads)

Esta guía documenta la estrategia de respaldos automáticos configurada en [docker-compose.yml](../docker-compose.yml) y los scripts en [scripts/backup](../scripts/backup).

---

## 1. Arquitectura implementada (cero builds externos)

Se agregaron dos servicios sidecar reutilizando las imágenes oficiales ya presentes en producción (`postgres:16-alpine` y `mongo:7.0`), por lo que **no requieren conexión a repositorios APK/APT durante `docker compose up`**:

| Servicio                                   | Qué respalda                                                                            | Horario por defecto (`America/Caracas` / `VET4`)                  | Carpeta de salida                            |
| ------------------------------------------ | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | -------------------------------------------- |
| `postgres-backup` (`postgres_backup_prod`) | Base de datos PostgreSQL (`pg_dump -Fc`) + archivos PDF en `./uploads_data` (`.tar.gz`) | Todos los días a las **02:00** (`POSTGRES_BACKUP_CRON=0 2 * * *`) | `./backups/postgres/` y `./backups/uploads/` |
| `mongo-backup` (`mongo_backup_prod`)       | Base de datos MongoDB Failover (`mongodump --archive --gzip`)                           | Todos los días a las **02:15** (`MONGO_BACKUP_TIME=02:15`)        | `./backups/mongo/`                           |

### Política de retención (GFS)

Cada respaldo pasa automáticamente por validación de integridad (`pg_restore --list`, `tar -tzf`, `gzip -t`) y se organiza con retención configurable vía variables de entorno:

- **Diarios (`daily/`)**: últimos `14` días (`BACKUP_RETENTION_DAILY_DAYS=14`).
- **Semanales (`weekly/`)**: copia automática los **domingos**, retenida `35` días (`BACKUP_RETENTION_WEEKLY_DAYS=35`).
- **Mensuales (`monthly/`)**: copia automática los **días 01 de cada mes**, retenida `180` días (`BACKUP_RETENTION_MONTHLY_DAYS=180`).

> [!IMPORTANT]
> **Respalda también `.env.prod` (y especialmente `TODO_ENCRYPTION_KEY`) fuera del servidor en un gestor/bóveda segura.**
> Sin `TODO_ENCRYPTION_KEY` no será posible descifrar el contenido de las tareas `privada` del módulo To-Do si restauras la base de datos en un servidor nuevo.

---

## 2. Operación diaria

### Levantar o actualizar los servicios de backup

```bash
docker compose up -d postgres-backup mongo-backup
```

### Ejecutar un respaldo manual inmediato

```bash
docker compose exec postgres-backup sh /scripts/backup-postgres.sh
docker compose exec mongo-backup sh /scripts/backup-mongo.sh
```

Si quieres forzar un respaldo inicial cada vez que arranque el contenedor, agrega `BACKUP_ON_START=true` temporalmente en `.env.prod` (déjalo en `false` para operación normal).

### Ver logs de los respaldos

```bash
docker compose logs -f postgres-backup mongo-backup
```

---

## 3. Regla 3-2-1 (Copia segura hacia NAS o servidor externo)

Los respaldos en `./backups` protegen ante errores lógicos o corrupción de la BD, pero si falla el disco o servidor completo necesitas una **copia externa** fuera de `srvdocker`.

### Arquitectura recomendada: Pull vs Push

- **Modo Pull (recomendado contra ransomware):** el **NAS o servidor de respaldo** se conecta hacia `srvdocker` usando un usuario SSH con permisos **de solo lectura** sobre `./backups` y hala los archivos. Si `srvdocker` se ve comprometido, no tiene credenciales para borrar ni cifrar las copias externas.
- **Modo Push (alternativa simple):** `srvdocker` envía las copias hacia un servidor/NAS remoto o carpeta SMB/NFS montada. Asegúrate de habilitar **snapshots inmutables** (ej. Btrfs/ZFS/TrueNAS/Synology Snapshot Replication) en el NAS destino.

### Opción A — Linux / NAS con SSH + `rsync` ([sync-offsite.sh](../scripts/backup/sync-offsite.sh))

1. **Crear usuario de solo lectura y clave SSH dedicada (ed25519 sin passphrase para cron):**
    ```bash
    # En el NAS / servidor de respaldo:
    ssh-keygen -t ed25519 -N "" -f /root/.ssh/id_ed25519_inventory_backup -C "inventory-backup-ro"

    # Copiar la clave pública (~/.ssh/id_ed25519_inventory_backup.pub) en ~/.ssh/authorized_keys
    # de un usuario con permiso SOLO LECTURA sobre ./backups en srvdocker.
    ```
2. **Probar la sincronización manualmente:**
    ```bash
    chmod +x scripts/backup/sync-offsite.sh
    SOURCE_DIR="backup_ro@srvdocker:/ruta/inventario/backend/backups/" \
    TARGET_DEST="/mnt/nas/inventario-backups/" \
    SSH_KEY="/root/.ssh/id_ed25519_inventory_backup" \
    LOG_FILE="/var/log/inventory-sync-offsite.log" \
    sh scripts/backup/sync-offsite.sh
    ```
    _(El script usa `rsync --partial --delete-delay`: no borra archivos viejos hasta terminar la transferencia.)_
3. **Programar diariamente a las 03:00 AM (después de los dumps de 02:00/02:15) con `crontab -e`:**
    ```cron
    0 3 * * * SOURCE_DIR="backup_ro@srvdocker:/ruta/inventario/backend/backups/" TARGET_DEST="/mnt/nas/inventario-backups/" SSH_KEY="/root/.ssh/id_ed25519_inventory_backup" LOG_FILE="/var/log/inventory-sync-offsite.log" /bin/sh /ruta/sync-offsite.sh
    ```

### Opción B — Windows Server / Task Scheduler hacia NAS SMB ([sync-offsite.ps1](../scripts/backup/sync-offsite.ps1))

1. Crear una cuenta de servicio SMB con permisos mínimos de escritura **solo** sobre la carpeta destino `\\NAS\Backups\Inventario` (siempre con snapshots activos en el NAS).
2. Probar el script desde PowerShell:
    ```powershell
    powershell -ExecutionPolicy Bypass -File .\scripts\backup\sync-offsite.ps1 `
      -SourceDir "C:\ruta\inventario\backend\backups" `
      -DestinationUnc "\\NAS\Backups\Inventario" `
      -LogFile "C:\ruta\inventario\backend\logs_data\sync-offsite.log"
    ```
3. Crear una tarea diaria a las **03:00 AM** en el **Programador de Tareas de Windows** ejecutando ese mismo comando con la cuenta de servicio.

### Cifrado previo opcional (si el NAS es compartido con otras áreas)

Si el NAS destino es accesible por personal fuera del equipo de soporte/seguridad, cifra los respaldos antes de copiarlos (o activa cifrado nativo de volumen en el NAS):

```bash
# Cifrar un dump o archivo con OpenSSL (AES-256-CBC + PBKDF2):
openssl enc -aes-256-cbc -pbkdf2 -salt \
  -in postgres_inventoryApp_Prod_YYYYMMDD_HHMMSS.dump \
  -out postgres_inventoryApp_Prod_YYYYMMDD_HHMMSS.dump.enc

# Descifrar cuando necesites restaurar:
openssl enc -d -aes-256-cbc -pbkdf2 \
  -in postgres_inventoryApp_Prod_YYYYMMDD_HHMMSS.dump.enc \
  -out postgres_inventoryApp_Prod_YYYYMMDD_HHMMSS.dump
```

---

## 4. Bóveda segura para `.env.prod` y `TODO_ENCRYPTION_KEY`

> [!CAUTION]
> **Nunca guardes `.env.prod` ni `TODO_ENCRYPTION_KEY` en texto plano dentro de la misma carpeta `./backups`.**
>
> - Si un tercero accede a `./backups` + la llave, podría descifrar las tareas **privadas** del módulo To-Do.
> - Si pierdes `TODO_ENCRYPTION_KEY`, los To-Do privados existentes quedarán **irrecuperables** incluso teniendo el dump íntegro de PostgreSQL.

### Qué debes resguardar en la bóveda

- `TODO_ENCRYPTION_KEY` (clave maestra de cifrado AES-256-GCM de To-Do privados).
- `ACCESS_TOKEN_SECRET`, `REFRESH_TOKEN_SECRET`, `SIGNED_COOKIE_SECRET`, `INTERNAL_SHARED_SECRET`.
- Credenciales de PostgreSQL, Redis, RabbitMQ y MongoDB.
- Credenciales SMTP corporativas y certificados TLS (`./certbot/` y `*.pem`).

### Opciones recomendadas (sin depender de nube pública)

1. **KeePassXC (recomendado para equipos pequeños/medianos sin gestor centralizado):**
    - Crea una base `.kdbx` cifrada con **Argon2id** + contraseña maestra robusta (+ archivo llave opcional).
    - Guarda cada variable crítica como entrada (o adjunta `.env.prod` dentro de la entrada).
    - Almacena el archivo `.kdbx` en una ubicación corporativa respaldada (SharePoint / NAS restringido) distinta a `./backups`.
    - Mantén al menos **2 custodios autorizados** en TI con acceso a la contraseña maestra.
2. **Bitwarden / Vaultwarden corporativo:**
    - Ideal si el equipo ya usa (o puede desplegar) un gestor de contraseñas compartido con roles, auditoría y rotación controlada.
3. **Copia cifrada "Break-Glass" de `.env.prod` (respaldo de emergencia):**
    ```bash
    # Generar archivo cifrado (guarda la passphrase SOLO en tu gestor/bóveda):
    openssl enc -aes-256-cbc -pbkdf2 -salt -in .env.prod -out env.prod.enc

    # Restaurar en caso de desastre:
    openssl enc -d -aes-256-cbc -pbkdf2 -in env.prod.enc -out .env.prod
    ```
    Guarda `env.prod.enc` en una ruta **separada** de `./backups` (ej. carpeta de administración de TI o medio físico seguro) y la passphrase en la bóveda.

---

## 5. Prueba periódica de restauración (mensual recomendada)

El script [restore-postgres.sh](../scripts/backup/restore-postgres.sh) restaura por defecto sobre una **base de datos temporal** (`inventory_restore_test`) y **bloquea sobrescribir producción** salvo que se pase explícitamente `ALLOW_PROD_OVERWRITE=true`.

### Probar restauración de PostgreSQL sin afectar producción

```bash
docker compose exec postgres-backup sh /scripts/restore-postgres.sh \
  /backups/postgres/daily/postgres_inventoryApp_Prod_YYYYMMDD_HHMMSS.dump \
  inventory_restore_test
```

Si quieres limpiar la BD temporal después de verificar:

```bash
docker compose exec postgres psql -U postgres -d postgres -c "DROP DATABASE IF EXISTS inventory_restore_test;"
```

### Probar restauración de MongoDB en base temporal

```bash
docker compose exec mongo-backup sh /scripts/restore-mongo.sh \
  /backups/mongo/daily/mongo_prod_YYYYMMDD_HHMMSS.archive.gz \
  prod_restore_test
```

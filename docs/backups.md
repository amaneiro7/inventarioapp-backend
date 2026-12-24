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

## 3. Regla 3-2-1 (Copia externa fuera del servidor)

Los respaldos en `./backups` protegen ante errores lógicos o corrupción de la BD, pero si falla el disco o servidor completo necesitas una copia externa:

1. **Copia local adicional / NAS / otro servidor**: programa una sincronización diaria (ej. a las 03:00 AM) desde el servidor destino o NAS:
    ```bash
    # Desde servidor de respaldo / NAS Linux (SSH/rsync):
    rsync -avz --delete usuario@srvdocker:/ruta/inventario/backend/backups/ /mnt/nas/inventario-backups/
    ```
    O desde Windows Task Scheduler usando `robocopy`:
    ```powershell
    robocopy C:\ruta\inventario\backend\backups \\NAS\Backups\Inventario /MIR /R:3 /W:10
    ```
2. **Elementos críticos fuera de `./backups` que debes guardar en tu bóveda segura**:
    - `.env.prod` (incluye `TODO_ENCRYPTION_KEY`, `JWT_SECRET`, credenciales).
    - Certificados TLS (`./certbot/` y archivos `*.pem`).

---

## 4. Prueba periódica de restauración (mensual recomendada)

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

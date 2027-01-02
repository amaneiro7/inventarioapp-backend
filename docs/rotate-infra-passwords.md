# Guía Manual — Cambio de Contraseñas de Infraestructura (Docker)

Comandos `docker exec` listos para copiar y pegar en PowerShell cuando necesites cambiar las claves de **PostgreSQL**, **Redis**, **RabbitMQ** y **MongoDB** eligiendo tú mismo contraseñas fáciles de usar en pgAdmin, MongoDB Compass o RabbitMQ Management UI.

> **Reglas mínimas para que no falle la app en producción:**
>
> - No uses ninguna de las claves débiles bloqueadas por `assertProductionSecrets`: `Man12345`, `guest`, `postgres`, `password`, `admin`, `123456` (ni vacío).
> - Evita caracteres que rompen URLs de conexión o comandos de shell: `@`, `:`, `/`, `#`, `?`, `$`, `'`, `"`.
> - Si tu `.env.development` apunta a los mismos contenedores Docker, actualiza las claves también ahí.

---

## 1. PostgreSQL (`postgres_prod`)

1. Cambia la contraseña dentro del contenedor pasando la sentencia por stdin (reemplaza `postgres` si tu `POSTGRES_USER` es distinto):

```powershell
"ALTER USER postgres WITH PASSWORD 'TU_CLAVE_POSTGRES';" | docker exec -i postgres_prod psql -U postgres -v ON_ERROR_STOP=1
```

2. Actualiza `POSTGRES_PASSWORD=TU_CLAVE_POSTGRES` en `.env.prod` (y `.env.development` si aplica).

3. Verifica la conexión **real por TCP/`scram-sha-256`** desde el host en el puerto `5430` (usar `docker exec psql` interno puede dar falso positivo porque `pg_hba.conf` suele tener `local/127.0.0.1 trust`):

```powershell
node -e "require('dotenv').config({path:'.env.prod'}); const {Client}=require('pg'); const c=new Client({host:'127.0.0.1',port:5430,user:process.env.POSTGRES_USER,password:process.env.POSTGRES_PASSWORD,database:process.env.POSTGRES_DB}); c.connect().then(()=>c.query('SELECT current_user')).then(r=>{console.log('OK:',r.rows[0]);c.end()}).catch(e=>{console.error(e.message);process.exit(1)})"
```

Debe imprimir `OK: { current_user: 'postgres' }`.

---

## 2. Redis (`redis_prod`)

Redis no guarda la clave en disco; toma `--requirepass` al iniciar el contenedor.

1. Actualiza `REDIS_PASSWORD=TU_CLAVE_REDIS` en `.env.prod` (y `.env.development` si aplica).

2. Recrea el contenedor para que Docker Compose tome la nueva variable:

```powershell
docker compose --env-file .env.prod up -d --force-recreate redis
```

3. Verifica (debe responder `PONG`):

```powershell
docker exec redis_prod redis-cli -a "TU_CLAVE_REDIS" ping
```

---

## 3. RabbitMQ (`rabbitmq_prod`)

1. Verifica qué usuario existe actualmente (por defecto `appadmin`):

```powershell
docker exec rabbitmq_prod rabbitmqctl list_users
```

2. Cambia la contraseña del usuario (reemplaza `appadmin` si tu `RABBITMQ_USER` es distinto):

```powershell
docker exec rabbitmq_prod rabbitmqctl change_password appadmin "TU_CLAVE_RABBIT"
```

3. Actualiza `RABBITMQ_PASSWORD=TU_CLAVE_RABBIT` en `.env.prod` (y `.env.development` si aplica).

4. Verifica autenticación (debe responder `Success`):

```powershell
docker exec rabbitmq_prod rabbitmqctl authenticate_user appadmin "TU_CLAVE_RABBIT"
```

---

## 4. MongoDB (`mongo_prod`)

1. Cambia la contraseña del usuario `root` en la BD `admin` (reemplaza `CLAVE_ACTUAL_MONGO` y `root` si tu `MONGO_USER` es distinto):

```powershell
docker exec -it mongo_prod mongosh -u root -p "CLAVE_ACTUAL_MONGO" --authenticationDatabase admin --eval "db.getSiblingDB('admin').changeUserPassword('root', 'TU_CLAVE_MONGO')"
```

2. Actualiza `MONGO_PASSWORD=TU_CLAVE_MONGO` en `.env.prod` (y `.env.development` si aplica). Si también defines `MONGO_URL`, actualiza la clave dentro de esa URL.

3. Recrea `mongo` y `mongo-backup` para que su healthcheck y backups usen la nueva variable:

```powershell
docker compose --env-file .env.prod up -d --force-recreate mongo mongo-backup
```

4. Verifica (debe responder `{ ok: 1 }`):

```powershell
docker exec mongo_prod mongosh --quiet -u root -p "TU_CLAVE_MONGO" --authenticationDatabase admin --eval "db.adminCommand('ping')"
```

---

## 5. Paso Final — Recrear Dependientes y Verificar

Una vez guardadas las 4 claves en `.env.prod`, recrea los contenedores consumidores:

```powershell
docker compose --env-file .env.prod up -d --force-recreate backend monitoring-worker postgres-backup mongo-backup
```

Comprueba el estado de los servicios y el endpoint de salud:

```powershell
docker compose ps
```

Luego abre o consulta `GET http://localhost:<PORT>/health` y confirma que PostgreSQL, Redis, RabbitMQ y MongoDB respondan en verde.

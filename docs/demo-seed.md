# Seeder de Demo / Portafolio (`scripts/demo/seed-demo-data.js`)

Puebla una base de datos PostgreSQL limpia con datos **100% ficticios** de la empresa de ejemplo **NovaTech Demo Corp** (`@novatech.demo`), sin ningún dato real corporativo.

> [!IMPORTANT]
> Este script **no está en `Sequelize/seeders/`**, por lo que `pnpm seed:all` y `pnpm run seed:prod:all` nunca lo ejecutarán por accidente. Además, bloquea automáticamente ejecutarse si `NODE_ENV=production` o si el nombre de la BD contiene `prod` (salvo que se pasen explícitamente `--allow-prod-demo --confirm-demo`).

## 1. Qué datos crea (idempotente)

- **Acceso y configuración:** roles (`1: Admin`, `2: Estándar`, `8: Portal`), permisos básicos de portal/soporte, grupos de permisos, políticas de acceso y `settings` (`ALLOWED_EMAIL_DOMAINS=["novatech.demo"]`, `PUBLIC_SIGNATURE_INCLUDE_PHONE="true"`, `SECURITY_ANTIVIRUS_*`).
- **Geografía y sedes:** 2 regiones administrativas, 2 regiones, 2 estados, 2 ciudades, 2 tipos de sitio, 2 ISP links, 2 `sites` con coordenadas (`latitude`/`longitude`) y 3 `locations` con `subnet`.
- **Organigrama, empleados y usuarios:** 3 `unidades` jerárquicas, 3 `cargos`, 4 empleados ficticios y 3 usuarios activos (`password_never_expires = true`).
- **Inventario de hardware:** categorías, marcas, RAM, discos, procesadores, SO Windows 10/11, modelos, **5 equipos** (desktops, laptop, monitor vinculado vía `parent_device_id` y equipo en almacén).
- **Software y cumplimiento Antivirus:** `NovaAV Endpoint Protection` (`ANTIVIRUS`) + `LibreOffice Suite`, licencias y asignaciones (2 equipos protegidos y **1 equipo intencionalmente sin antivirus** para ver la bandeja de Seguridad en vivo).
- **Knowledge Base, Tickets y To-Do:** 2 manuales, 2 errores conocidos, catálogo de tickets (área, categoría y 2 plantillas), 2 tickets (`OPEN` e `IN_PROGRESS`) y 2 tareas (`TEAM` y `ASSIGNED`).

## 2. Cómo levantarlo desde cero (Demo / Portafolio)

1. Crea una base de datos PostgreSQL vacía (por ejemplo `inventory_demo`) y apunta tus variables en `.env.development` (o pásalas por entorno).
2. Ejecuta las migraciones:
    ```powershell
    $env:POSTGRES_DB="inventory_demo"
    pnpm run migration:all
    ```
3. Ejecuta el seeder de demo (puedes correrlo varias veces seguidas, es 100% idempotente):
    ```powershell
    $env:POSTGRES_DB="inventory_demo"
    pnpm run demo:seed
    ```

## 3. Credenciales de demostración

| Rol / Perfil           | Tipo     | Correo                       | Contraseña        |
| ---------------------- | -------- | ---------------------------- | ----------------- |
| **Admin**              | `STAFF`  | `admin.demo@novatech.demo`   | `DemoAdmin2027!`  |
| **Estándar (Soporte)** | `STAFF`  | `soporte.demo@novatech.demo` | `DemoStaff2027!`  |
| **Portal (Empleado)**  | `PORTAL` | `ana.torres@novatech.demo`   | `DemoPortal2027!` |

> Nota: Las cuentas `PORTAL` están diseñadas para login vía LDAP en el flujo real; en una demo local puedes probar el portal usando las credenciales mostradas arriba si tu entorno habilita login local o ajustando el usuario de prueba en `users`.

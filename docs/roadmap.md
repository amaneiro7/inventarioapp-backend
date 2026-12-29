# Roadmap Técnico y de Producto — Inventario App Backend

Última actualización: 2026-12-25

---

## Completado y Verificado

- **Infraestructura, Mensajería y Resiliencia:**
    - Event Bus en RabbitMQ con Topic Exchange (`inventoryapp-events`), colas de reintento con TTL y Dead-Letter Queues (`dead_letter.*`).
    - Failover en MongoDB y `FailoverRecoveryJob` tolerante a fallos sin detener la aplicación principal.
    - Worker desacoplado de monitoreo (`MonitoringApp` / `start:monitor`) con historial de disponibilidad (`device_monitoring_uptimes`, `location_monitoring_uptimes`), resúmenes por equipo/sede y dashboards globales.
    - Endpoint de salud `GET /health` y `GET /api/v1/health` (`HealthCheckService`) verificando PostgreSQL, Redis, RabbitMQ y MongoDB.
- **Dominios y Nuevas Capacidades:**
    - Jerarquía de periféricos en `Device` (`parentDeviceId`, `peripheralIds`, `SyncPeripheralsOnParentDeviceChanged`).
    - Agrupación de `OperatingSystem` mediante `OperatingSystemFamily`, `OperatingSystemArq` y versiones con IDs secuenciales, CRUD, eventos de dominio y registro en `History`.
    - Nuevos contextos: `Software`, `SoftwareLicense` (con detalle de `changes` por campo), `SoftwareAssignment`, `Manual` (Markdown + adjunto PDF) y `KnownError`, incluyendo seeds y dashboards.
    - Reemplazo de `xlsx` por `write-excel-file` para exportación segura a Excel.
- **Seguridad, RBAC/ABAC y Concurrencia:**
    - Políticas de acceso (`AccessPolicy`) por `roleId`, `cargoId` y `unidadId`, con restricción por categoría (`allowedCategoryIds`) expuesta en `GET /api/v1/auth/me/permissions`.
    - Campos inmutables protegidos en `Device` y `Employee` (`employees:edit-immutable-fields`).
    - Visibilidad granular de `History` y `HistoryDashboard` por permisos y `allowedCategoryIds`, junto a `HistoryEnricher` polimórfico.
    - Concurrencia optimista (`version` + HTTP `409`) en `Device`, `Employee`, `Location`, `AccessPolicy`, `Todo` y `SoftwareProfile`.
    - Caché Redis en `UserAuthorizationService` (`authz:*`) con invalidación por eventos de `AccessPolicy`, `PermissionGroup` y `Permission`.
    - **Backups Automáticos**: sidecars `postgres-backup` y `mongo-backup` en `docker-compose.yml` con retención GFS (diario/semanal/mensual), respaldo de `./uploads_data` y scripts de verificación/restauración segura (`scripts/backup/`, `docs/backups.md`).
    - **Fase 4 (Perfiles Estándar de Software)**: `SoftwareProfile`, items requeridos/opcionales, aplicación idempotente (`SoftwareProfileApplier`), reporte de cumplimiento (`DeviceSoftwareComplianceChecker`), rutas HTTP, migración, seeder de permisos y pruebas DB.
    - **Fase 5 (Módulo To-Do)**: tareas privadas cifradas AES-256-GCM por usuario, colas `equipo` y `asignada` con alcance jerárquico `Unidad` + `todos:manage-cross-unit`, protección de campos de gobierno/borrado, checklist, comentarios, carga masiva (dispositivos y Excel, máx. 300), mailer deshabilitado (`MAIL_NOTIFICATIONS_ENABLED=false`) y pruebas DB.
- **Calidad, Linting, HTTP, Swagger y Pruebas:**
    - Actualización a **Express 5** (`5.3.0`) en `package.json` y configuración de `query parser: 'extended'` en `src/apps/server.ts` para conservar `filters[0][field]=...` en `CriteriaFromUrlConverter`.
    - Cierre de Swagger (`from`/`to`, `409`/`422`/`403`, `/access-policies`, campo `version` y `allowedCategoryIds`) y soporte para `version` obligatoria mediante `REQUIRE_OPTIMISTIC_VERSION=true`.
    - Pruebas de integración contra **PostgreSQL real (`inventory_test`)** con `pnpm run test:db` cubriendo `DeviceAssociation`, `LocationAssociation`, concurrencia optimista, `HistoryDashboard` ABAC y transacciones de cupos en `SoftwareAssignment`.
    - Migración a `oxlint` + Prettier + Husky (`0` warnings/errors), `tsc --noEmit` (`0` errores) y `79` suites / `393` tests unitarios e integración HTTP (+ `test:db`).
- **Auditoría Completa por Bloques (Bloques 1A, 1B, 2, 3, 4, 5 y 6) — Cerrada:**
    - Endurecimiento de autenticación local/LDAP, transacciones de cuenta, caché y `TokenDenylist` (Bloque 1A).
    - Integridad jerárquica en `Unidad`, diffs N:M y concurrencia optimista (`version`) en `Unidad`, `Cargo` y `PermissionGroup` (Bloque 1B).
    - Unicidad, borrado auditado, transacciones atómicas e historial en `Device` / `History` (Bloque 2).
    - Orden `save`/`publish`, caché de monitoreo, conteo `distinct` y consistencia en `Location` (Bloque 3).
    - Correlativo anual de `Shipment`, filtros de marca, `ModelSeries` y borrado de procesadores (Bloque 4).
    - Validaciones de referencias (`409`), caché en `TodoBulkCreator`, validaciones `Todo`/`KnowledgeBase` y trazabilidad `userId` en eventos (Bloque 5).
    - CORS estricto por URL/hostname exacto, enmascaramiento de `isProtected` en `GET /settings/:key`, `SCAN`/`UNLINK` no bloqueante preservando `denylist:*`, fail-fast de secretos en producción, `timingSafeEqual` en `internalAuthMiddleware`, validación estricta de `SettingsValue`/`Criteria`, manejo de `DISABLE_TIME_CHECKS` y limpieza de archivos muertos (Bloque 6).
- **Fase 1 — Activación Final y Base de Respaldos:**
    - `REQUIRE_OPTIMISTIC_VERSION=true` activado por defecto en `config/index.ts`, `.env.example` y entornos locales.
    - Contenedores `postgres-backup` y `mongo-backup` levantados y verificados con pruebas exitosas de respaldo/restauración.
    - Scripts y guía 3-2-1 hacia NAS/servidor externo y bóveda segura para `TODO_ENCRYPTION_KEY` / `.env.prod` (`scripts/backup/sync-offsite.sh`, `scripts/backup/sync-offsite.ps1`, `docs/backups.md`).
- **Coordenadas en `Site` y Ordenamiento en `Location`:**
    - Columnas `latitude` y `longitude` (`DECIMAL(10, 7) NULL`) en `sites` con validación de rango y par completo (`SiteLatitude`, `SiteLongitude`).
    - Timestamps `created_at`/`updated_at` en `locations`, allowlist explícita de `orderBy` (`name`, `typeOfSiteId`, `locationStatusId`, `subnet`, `updatedAt`, entre otros) y `OrderType` insensible a mayúsculas (`ASC`/`DESC`).
- **Fase 2 — Separación de Identidad (`Employee` vs `User`):**
    - Nuevo Value Object `UserType` (`STAFF | PORTAL | SYSTEM`) en `users.user_type` + rol `8: Portal`, manteniendo `Employee.type` exclusivamente laboral (`regular`, `contractor`, `apprentice`, `generic`).
    - Relación inversa `Employee.hasOne(User)` exponiendo `user: { id, userType, status, roleId } | null` y filtro por `userType`.
    - **JIT Provisioning** en `UserLoginLdap` (crea cuenta `PORTAL` real en el primer login LDAP), bloqueo de `PORTAL` en login/refresh local y de `SYSTEM` en LDAP, promoción `PORTAL` → `STAFF` desde `CreateUserFromEmployee`, y `userType` expuesto en JWT, auth response y `GET /api/v1/auth/me/permissions`.
- **LDAP Real (`ldapts`) + Entorno LLDAP de Desarrollo:**
    - `LdapActiveDirectoryService` implementado con `ldapts` (modos Bind-and-Search y Direct UPN Bind, escape RFC 4515).
    - `docker-compose.ldap.yml` + `scripts/ldap/seed-lldap.js` (`pnpm run ldap:up`, `pnpm run ldap:seed`).
- **Fase 3 — Importación y Sincronización Masiva Asistida (PowerShell / Excel):** _(pendiente ejecutar migración `20261226000100` y seeder `20261226000200`)_
    - Parser `.xlsx` (`ExcelDeviceImportParser`) leyendo hoja `Data` y resumiendo hoja `Errores`.
    - Normalización y matchers inteligentes (`ImportNormalizer`): ubicación por código `Agencia (xxx)` + comodín `?` para acentos perdidos + fallback por `IPAddress` vs `locations.subnet` (IPv4 plana `/24` y CIDR), procesadores por `numberModel` (token completo) y colección/frecuencia, SO (`Windows 10/11 <build>`, `Windows 7/8/8.1`), marcas/modelos genéricos, `RAM_Modulos`, `HDD_principal` y prefijo `DOMINIO\`.
    - Memoria de decisiones en tabla `import_aliases` (`GET/POST /api/v1/imports/aliases`, `DELETE /api/v1/imports/aliases/:id`).
    - Dry-run (`POST /api/v1/imports/devices/preview`) y ejecución (`POST /api/v1/imports/devices/apply`) con creación automática de equipos nuevos, conservación de `employeeId` cuando `Usuario` viene vacío, protección de campos inmutables en `UPDATE`, permisos `imports:*` y auditoría en `History`.

---

## Pendientes Operativos del Administrador (fuera de código)

- Programar la sincronización diaria (03:00 AM) hacia el NAS o servidor externo con [sync-offsite.sh](../scripts/backup/sync-offsite.sh) (modo Pull recomendado) o [sync-offsite.ps1](../scripts/backup/sync-offsite.ps1) según [docs/backups.md](backups.md).
- Resguardar `.env.prod` y `TODO_ENCRYPTION_KEY` en una bóveda segura separada de `./backups` (KeePassXC, Vaultwarden o `env.prod.enc` cifrado con OpenSSL).
- Rotar la App Password de Gmail de pruebas que estuvo hardcodeada anteriormente en `config/index.ts`.

---

## Fase 4 — Gestor de Tickets de Soporte (Multi-área ESM)

_(Las anteriores Fases 4 "Perfiles Estándar de Software" y 5 "Servicio To-Do" ya fueron implementadas y verificadas.)_

- **Fase 4A — Catálogo Multi-área, Enrutamiento Regional, SLA Hábil y Permisos Portal (completada):**
    - Tablas (`ticket_areas`, `ticket_categories`, `ticket_templates`, `ticket_routing_rules`, `tickets`, `ticket_approvals`, `ticket_comments`, `ticket_attachments`, `ticket_checklist_items`, `ticket_activities`), migración y seeders de permisos/catálogo inicial + política `Portal Empleados` (`role_id = 8`).
    - Motor `TicketRoutingEngine` (por plantilla/área y región/región administrativa) y `BusinessHoursSlaCalculator` (horario hábil `America/Caracas`).
    - Endpoints `/api/v1/ticket-catalog/*` (portal, administración CRUD y simulación de enrutamiento).
- **Fase 4B — Operación Completa Portal + Consola TI (completada):**
    - Agregado `Ticket` con máquina de estados (`PENDING_APPROVAL`, `OPEN`, `IN_PROGRESS`, `WAITING_USER`, `RESOLVED`, `CLOSED`, `CANCELLED`), FCR configurable, pausa/reanudación SLA, redirección in-place, `cancelAndClone`, CSAT con expiración (+5 días hábiles) y autocierre (+3 días hábiles).
    - Adjuntos seguros en `UPLOAD_DIR/tickets/` (máx. 10 MB, validación magic bytes `JPG/PNG/WebP/PDF` y protección path traversal).
    - 21 endpoints `/api/v1/tickets/*` con `hasAnyPermission`, aislamiento por unidad/jerarquía y ocultamiento de notas internas al portal.
- **Fase 4C — Worker SLA/Autocierre y Dashboard de Tickets (completada):**
    - Job periódico `TicketSlaAndAutoCloseJob` (evaluación `ON_TRACK -> AT_RISK -> BREACHED`, autocierre de tickets `RESOLVED`, alertas best-effort por correo y trigger manual `POST /api/v1/tickets/jobs/run-sla-check`).
    - Dashboard de métricas `GET /api/v1/tickets/dashboard` (totales, SLA compliance, CSAT, FCR, tiempo promedio de resolución y desgloses por estado, prioridad, área, unidad y top plantillas).

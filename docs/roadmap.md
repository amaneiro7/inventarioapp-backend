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
    - Migración a `oxlint` + Prettier + Husky (`0` warnings/errors), `tsc --noEmit` (`0` errores) y `79` suites / `387` tests unitarios e integración HTTP (+ `test:db`).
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

---

## Pendientes Operativos del Administrador (fuera de código)

- Programar la sincronización diaria (03:00 AM) hacia el NAS o servidor externo con [sync-offsite.sh](../scripts/backup/sync-offsite.sh) (modo Pull recomendado) o [sync-offsite.ps1](../scripts/backup/sync-offsite.ps1) según [docs/backups.md](backups.md).
- Resguardar `.env.prod` y `TODO_ENCRYPTION_KEY` en una bóveda segura separada de `./backups` (KeePassXC, Vaultwarden o `env.prod.enc` cifrado con OpenSSL).
- Rotar la App Password de Gmail de pruebas que estuvo hardcodeada anteriormente en `config/index.ts`.

---

## Fase 2 — Separación de Identidad (`Employee` vs `User`: Tipo Laboral y Tipo de Usuario)

Objetivo: dejar `Employee.type` exclusivamente para la relación laboral/organizacional y mover la clasificación de acceso/cuenta a `User` (habilitando tanto el sistema administrativo actual como el futuro Portal de Empleados vía Active Directory).

1. **Clasificación sugerida en `User` (`userType`):**
    - `STAFF` (o `OPERATOR` / `SERVICE_USER`): usuario operativo del inventario / soporte TI asignado a un empleado real.
    - `PORTAL` (o `SELF_SERVICE`): usuario empleado que ingresa vía AD/LDAP únicamente al portal de autogestión (tickets y manuales).
    - `SYSTEM` (o `KIOSK` / `MONITOR`): cuentas genéricas/técnicas asociadas a `EmployeeTypesEnum.GENERIC` (ej. `admin`, `dashboard`/TV de monitoreo).
    - _(La granularidad de qué módulos o pantallas ve cada uno se sigue controlando por `Role` + `AccessPolicy` + `PermissionGroup`.)_
2. **`Employee.type` exclusivamente laboral:**
    - `regular`, `contractor`, `apprentice`, `generic` (sin mutar a `'service'` al crear o suspender cuentas en `users`).
3. **Alineación de casos de uso y migración segura:**
    - Ajustar `UserLoginLocal`, `UserLoginLdap`, `AuthRefhreshTokenUseCase`, `CreateUserFromEmployee`, `UserDisabledAccount` y `UserReactivateAccount`.
    - Migrar los registros históricos con `employees.type = 'service'` sin interrumpir sesiones activas.

---

## Fase 3 — Importación y Sincronización Masiva Asistida (PowerShell / Excel)

Objetivo: eliminar los seeders manuales recurrentes cuando se extraen datos reales desde equipos vía PowerShell/Excel y surgen diferencias de nombres, encoding o dependencias faltantes.

1. **Pipeline de Ingesta y Normalización:**
    - Carga de Excel (`.xlsx`) o JSON enviado por script PowerShell desde endpoint administrativo protegido.
    - Limpieza automática previa al matching: reparación de mojibake UTF-8/Latin-1, normalización Unicode (`NFD` sin acentos), colapso de espacios múltiples y case-folding.
2. **Resolución Inteligente y Memoria de Alias (Fuzzy Matching):**
    - Identificación primaria del equipo por `serial`, `activo` o `computerName`.
    - Resolución por nombre + similitud (Levenshtein/trigram) para `Location`, `Processor`, `ModelSeries`, `OperatingSystem` y `Employee`, mostrando porcentaje de confianza.
    - Tabla/diccionario de **Alias** (`import_aliases`): cuando el administrador confirma que `"Ub. Piso 2 - Cafeteria "` corresponde a un `locationId`, queda guardado para futuras importaciones.
3. **Dry-Run (Vista Previa en Fases) y Ejecución Transaccional:**
    - **Fase previa (dependencias):** detecta modelos, procesadores o registros catálogo inexistentes para crearlos o mapearlos antes de procesar los equipos.
    - **Reporte de Diff:** vista previa exacta (`oldValue` -> `newValue`), errores/ambigüedades pendientes de confirmación y aplicación atómica en lote registrando auditoría en `History`.

---

## Fase 4 — Gestor de Tickets de Soporte (y siguientes pasos)

_(Las anteriores Fases 4 "Perfiles Estándar de Software" y 5 "Servicio To-Do" ya fueron implementadas y verificadas.)_

1. **Modelado de Dominio:**
    - `Ticket`, `TicketComment`, `TicketAttachment`, categorías, SLA y máquina de estados (`OPEN`, `IN_PROGRESS`, `WAITING_USER`, `RESOLVED`, `CLOSED`).
    - Vinculación nativa con `Employee`, `Device`, `Manual` y `KnownError` (y creación de tareas en `TodoTask` desde un ticket).
2. **Dos modos de acceso:**
    - **Portal Empleado (`PORTAL` / LDAP):** autogeneración de tickets, seguimiento propio y consulta de manuales.
    - **Consola TI (`STAFF`):** triage, asignación, resolución documentada, métricas SLA y trazabilidad en `History`.
3. **Worker RabbitMQ de Tickets:**
    - Alertas de SLA, notificaciones asíncronas y agregación de métricas.

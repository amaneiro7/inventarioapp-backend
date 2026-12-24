# Roadmap Técnico y de Producto — Inventario App Backend

Última actualización: 2026-12-23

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
    - Concurrencia optimista (`version` + HTTP `409`) en `Device`, `Employee`, `Location` y `AccessPolicy`.
    - Caché Redis en `UserAuthorizationService` (`authz:*`) con invalidación por eventos de `AccessPolicy`, `PermissionGroup` y `Permission`.
- **Calidad, Linting, HTTP y Pruebas:**
    - Actualización a **Express 5** (`5.3.0`) en `package.json` y configuración de `query parser: 'extended'` en `src/apps/server.ts` para conservar `filters[0][field]=...` en `CriteriaFromUrlConverter`.
    - Migración a `oxlint` + Prettier + Husky (`0` warnings/errors), `tsc --noEmit` (`0` errores) y 64 suites / 294 tests en Jest (incluyendo integración HTTP para `Server` Express 5, `Health`, `Auth/Permissions`, `Employee`, `Location`, `AccessPolicy`, `HistoryDashboard`, `Device`, `Software`, `KnowledgeBase` y `Shipment`).

---

## Fase 1 — Optimizaciones y Endurecimiento Técnico (Corto Plazo)

1. **Cierre de Concurrencia y Documentación Swagger:**
    - Hacer `version` obligatoria en los validadores `PATCH` de `Device`, `Employee`, `Location` y `AccessPolicy` cuando el frontend ya la envíe de forma consistente.
    - Alinear parámetros de consulta documentados en Swagger (p. ej. `from`/`to` en `/devices/uptime/dashboard`).
2. **Pruebas de Integración con PostgreSQL Real (Test DB):**
    - Cubrir en base de datos de pruebas las asociaciones complejas de Sequelize (`DeviceAssociation`, `LocationAssociation`, `TotalChangeLastThreMonthsByCategory`), bloqueos optimistas reales (`version`) y asignación de cupos en `SoftwareAssignment`.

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

## Fase 4 — Servicio To-Do (Operativo TI)

1. **Módulo en este backend + Worker RabbitMQ:**
    - Entidad `TodoTask` (título, descripción, prioridad, estado, fecha límite, asignado, creador, referencia opcional a `Device` / `Location`).
    - Endpoints REST + validadores + permisos RBAC + auditoría en `History`.
    - Worker escuchando eventos RabbitMQ para recordatorios de vencimiento y notificaciones.

---

## Fase 5 — Gestor de Tickets de Soporte

1. **Modelado de Dominio:**
    - `Ticket`, `TicketComment`, `TicketAttachment`, categorías, SLA y máquina de estados (`OPEN`, `IN_PROGRESS`, `WAITING_USER`, `RESOLVED`, `CLOSED`).
    - Vinculación nativa con `Employee`, `Device`, `Manual` y `KnownError` (y creación de tareas en `TodoTask` desde un ticket).
2. **Dos modos de acceso:**
    - **Portal Empleado (`PORTAL` / LDAP):** autogeneración de tickets, seguimiento propio y consulta de manuales.
    - **Consola TI (`STAFF`):** triage, asignación, resolución documentada, métricas SLA y trazabilidad en `History`.
3. **Worker RabbitMQ de Tickets:**
    - Alertas de SLA, notificaciones asíncronas y agregación de métricas.

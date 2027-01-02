# Arquitectura del Sistema

Este documento describe la arquitectura técnica del backend de **Inventario & Mesa de Ayuda**, combinando el nivel de **Contenedores** (despliegue e integraciones), la **Arquitectura Interna** (DDD / Hexagonal) y los **Mecanismos Transversales** (mensajería, caché, concurrencia y seguridad).

---

## 1. Vista de Contenedores

```mermaid
flowchart TB
    Browser["Frontend Web / Portal Empleados"]
    Agent["Agente PowerShell (Windows GPO)"]
    PublicClient["Intranet / Firma Publica"]

    Nginx["Nginx Reverse Proxy (TLS + IP real)"]
    API["Backend HTTP API (Express 5 + Awilix)"]
    Worker["Worker de Monitoreo (MonitoringApp)"]

    PG[("PostgreSQL 16 (Persistencia principal)")]
    Redis[("Redis 7 (Cache + Denylist + Authz)")]
    RMQ[["RabbitMQ (Topic Exchange)"]]
    Mongo[("MongoDB (Failover de Eventos)")]

    LDAP["Active Directory / LLDAP"]
    SMTP["Servidor SMTP (Notificaciones)"]
    Disk[("Volumen uploads_data (Adjuntos y PDFs)")]

    Browser --> Nginx
    PublicClient --> Nginx
    Agent -->|"Token M2M"| Nginx
    Nginx --> API

    API --> PG
    API --> Redis
    API --> RMQ
    API -.->|"Failover / Recovery"| Mongo
    API --> LDAP
    API --> SMTP
    API --> Disk

    Worker --> PG
    Worker --> Redis
    Worker --> RMQ
    Worker -.->|"ICMP Ping"| Agent
```

### Procesos de Ejecución

- **`InventarioBackendApp` (API HTTP):** sirve `/health`, `/api/v1/*` y Swagger UI (solo si `ENABLE_SWAGGER=true`), consume eventos de RabbitMQ y ejecuta jobs periódicos (`FailoverRecoveryJob`, `TicketSlaAndAutoCloseJob`).
- **`MonitoringApp` (Worker desacoplado):** sondea periódicamente (ICMP) dispositivos y ubicaciones críticas, almacena historiales de disponibilidad (`*_monitoring_uptimes`) y publica cambios de estado sin bloquear el event loop de la API.

---

## 2. Arquitectura Interna (Monolito Modular + DDD + Hexagonal)

El código de negocio está organizado en **Contextos Delimitados (_Bounded Contexts_)** dentro de `src/Contexts/`, aislados de los detalles de transporte y persistencia:

```text
src/
├── apps/
│   ├── controllers/     # Adaptadores de entrada HTTP (Express)
│   ├── routes/          # Definición de endpoints y validadores express-validator
│   ├── Middleware/      # Auth, RBAC/ABAC, Rate Limit, CORS, Security, ErrorHandler
│   ├── di/              # Contenedor de Inyección de Dependencias (Awilix)
│   ├── MonitoringApp/   # Punto de entrada del worker de monitoreo
│   └── server.ts        # Configuración de Express 5 y Swagger
└── Contexts/
    └── <BoundedContext>/
        ├── domain/          # Entidades, Value Objects, Eventos, Servicios e Interfaces de Repositorio
        ├── application/     # Casos de uso y suscriptores de eventos de dominio
        └── infrastructure/  # Repositorios Sequelize, Redis, RabbitMQ, LDAP, SMTP, parsers Excel, etc.
```

### Bounded Contexts Actuales (18)

| Contexto        | Responsabilidad                                                                 |
| :-------------- | :------------------------------------------------------------------------------ |
| `AccessControl` | Permisos, grupos de permisos, políticas `AccessPolicy` y caché `authz:*`.       |
| `AppSettings`   | Configuración dinámica (`settings`), dominios permitidos y estado de monitoreo. |
| `Auth`          | Login local/LDAP, emisión/rotación JWT y `TokenDenylistService`.                |
| `Brand`         | Catálogo de marcas y relación con categorías.                                   |
| `Category`      | Categorías principales (`MainCategory`) y categorías (`Category`).              |
| `Device`        | Activos TI, sub-entidades, consistencia, periféricos, monitoreo y evaluación.   |
| `employee`      | Estructura organizacional (`Unidad`, `Cargo`), empleados y firma pública.       |
| `Features`      | Procesadores, RAM, HDD/SSD, Sistemas Operativos (`Family`, `Version`, `Arq`).   |
| `History`       | Auditoría polimórfica de cambios (`HistoryEnricher`) y dashboard ABAC.          |
| `Import`        | Importación masiva asistida desde Excel (`ImportNormalizer`, `import_aliases`). |
| `KnowledgeBase` | Manuales (Markdown + PDF) y errores conocidos (`KnownError`).                   |
| `Location`      | Geografía (`AdministrativeRegion` → `Region` → `State` → `City`), sedes e ISP.  |
| `ModelSeries`   | Catálogo de modelos y sub-tablas (PC, laptop, monitor/TV, impresora, etc.).     |
| `Shared`        | Clases base DDD, `EventBus`, Redis, Mongo failover, `ExcelExporter`, `Ping`.    |
| `Shipment`      | Envíos de equipos con correlativo anual y snapshots de dispositivos.            |
| `Software`      | Software, licencias con cupos, asignaciones, perfiles y cumplimiento antivirus. |
| `Ticket`        | Catálogo ESM, enrutamiento regional, SLA hábil, ciclo de vida y dashboard.      |
| `Todo`          | Tareas privadas cifradas (AES-256-GCM) y colas de equipo/asignadas por unidad.  |
| `User`          | Cuentas (`STAFF`, `PORTAL`, `SYSTEM`), roles, historial y expiración de claves. |

_(Nota: `Shared` concentra primitivas transversales y `18` módulos representan dominios de negocio.)_

### Inyección de Dependencias (`Awilix`)

- Registrado modularmente en `src/apps/di/` con lifetimes estrictos (`singleton` / `scoped` / `transient`).
- Previene fugas de ciclo de vida (una dependencia `singleton` no puede inyectar otra de vida más corta) y facilita reemplazar implementaciones en pruebas unitarias e integración.

### Ciclo de Vida de una Petición HTTP (Express 5)

1. `trust proxy` configurado (`TRUST_PROXY`) + `query parser: 'extended'` (requerido en Express 5 para parsear `filters[0][field]=...`).
2. `helmet`/seguridad, `rateLimit`, `responseTime`, `morgan`, `cors` estricto por URL/hostname y `cookieParser`.
3. Ruta `/api/v1/*`: validadores `express-validator` → `authMiddleware` (JWT + `TokenDenylist`) → `hasPermission`/`hasAnyPermission` (RBAC/ABAC) → Controlador → Caso de Uso.
4. `errorHandler` global traduce errores de dominio (`InvalidArgumentError`, `OptimisticConcurrencyError`, `DoesNotExistError`, etc.) a códigos HTTP consistentes sin exponer detalles internos en producción.

---

## 3. Arquitectura Orientada a Eventos (EDA) y Resiliencia

- **Broker:** RabbitMQ con Topic Exchange centralizado (`inventoryapp-events`).
- **Routing Keys:** nombre del evento de dominio (ej. `device.created`, `device.updated`, `software_assignment.created`, `access_policy.updated`).
- **Colas de Reintento y Dead-Letter:** cada suscriptor tiene su cola principal, colas de reintento con TTL (`retry.*`) y cola de descarte (`dead_letter.*`) para evitar pérdida de mensajes ante fallos transitorios.
- **Failover en MongoDB:** si RabbitMQ no está disponible al publicar, el evento se persiste en MongoDB y `FailoverRecoveryJob` lo republica automáticamente cuando el broker vuelve a estar operativo.
- **Suscriptores destacados:**
    - `SyncPeripheralsOnParentDeviceChanged` (propaga ubicación/empleado del equipo padre a periféricos).
    - `UpdateEmployeeLocationOnDeviceChanged` (actualiza ubicación del empleado según equipo asignado).
    - `CreateAntivirusTaskOnDeviceDeployed` y `CompleteAntivirusTaskOnSoftwareAssigned` (automatización de cumplimiento de antivirus).
    - `GenericCacheInvalidator` e invalidadores específicos (`authz:*`, modelos, tickets, inventario).

---

## 4. Estrategia de Caché, Concurrencia y Seguridad

- **Caché distribuida (Redis):** `CacheService` usa TTLs diferenciados según volatilidad. La invalidación ocurre por eventos de dominio y también de forma manual mediante `CacheClearer` (por clave exacta o `patterns: string[]`). En limpieza por patrón se utiliza `SCAN`/`UNLINK` no bloqueante preservando siempre las claves `denylist:*`.
- **Concurrencia Optimista:** entidades críticas (`Device`, `Employee`, `Location`, `AccessPolicy`, `Unidad`, `Cargo`, `PermissionGroup`, `Todo`, `SoftwareProfile`, `Ticket`) incluyen columna `version` entera. Si la petición envía una versión obsoleta, el repositorio realiza actualización condicional y lanza `OptimisticConcurrencyError` (`HTTP 409 Conflict`). Con `REQUIRE_OPTIMISTIC_VERSION=true` (por defecto), las mutaciones exigen enviar `version`.
- **Seguridad Transversal:**
    - **JWT (`HS256`):** `issuer` fijo, `iat` entero, expiración corta y rotación real de `refreshToken` vía `POST /api/v1/auth/refresh-token`.
    - **Denylist en Redis:** revocación de `accessToken` en logout y revocación global por usuario (`denylist:user:<id>`) ante cambios sensibles (desactivación, reseteo/cambio de clave, cambio de rol/tipo). Soporta modo opcional _fail-closed_ (`DENYLIST_FAIL_CLOSED`).
    - **Secretos y Fail-Fast:** `assertProductionSecrets` valida en arranque de producción longitud mínima de secretos (≥ 32 chars), `INTERNAL_SHARED_SECRET` y contraseñas de infraestructura sin valores por defecto hardcodeados.
    - **Endpoints especiales:** `internalAuthMiddleware` (`timingSafeEqual`) para comunicación M2M y `publicClientMiddleware` (red privada RFC1918 o subnets registradas + rate limiting) para firma pública.

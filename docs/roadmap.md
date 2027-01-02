# Roadmap Técnico y de Producto — Inventario App Backend

Última actualización: 2027-01-02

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
    - Pruebas de integración contra **PostgreSQL real (`inventory_test`)** con `pnpm run test:db` cubriendo `DeviceAssociation`, `LocationAssociation` (incluyendo ordenamiento geográfico paginado e hidratación `ispLinks`), concurrencia optimista, `HistoryDashboard` ABAC, transacciones de cupos en `SoftwareAssignment`, bandeja/tareas de antivirus y ciclo de `Tickets` (`10/10` tests).
    - Migración a `oxlint` + Prettier + Husky (`0` warnings/errors), `tsc --noEmit` (`0` errores) y `110` suites / `563` tests unitarios e integración HTTP (+ `test:db`).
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
- **Coordenadas en `Site`, Ordenamiento en `Location` y Sincronización BNC:**
    - Columnas `latitude` y `longitude` (`DECIMAL(10, 7) NULL`) en `sites` con validación de rango y par completo (`SiteLatitude`, `SiteLongitude`).
    - Timestamps `created_at`/`updated_at` en `locations`, allowlist explícita de `orderBy` (`name`, `typeOfSiteId`, `locationStatusId`, `subnet`, `updatedAt`, `createdAt`, `siteId`, `cityId`, `stateId`, `regionId`, `administrativeRegionId`) y `OrderType` insensible a mayúsculas (`ASC`/`DESC`).
    - Corrección de ordenamiento geográfico anidado en `LocationAssociation` (`subQuery: false` dejando solo joins 1:1 en la consulta principal), filtro `EXISTS`/`NOT EXISTS` para `ispLinkId` con validación de UUID e hidratación paginada por lote de `ispLinks` en `SequelizeLocationRepository` (`findLocationsWithIspLinks`).
    - Scripts CLI para sincronizar coordenadas/direcciones de agencias desde BNC (`pnpm run locations:sync-bnc`) y cerrar agencias ausentes (`pnpm run locations:close-missing`).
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
- **Infraestructura, Seguridad, Correo y M2M (cierre dic 2026):**
    - Transporte SMTP nativo (`SmtpClient` con `net`/`tls` sin dependencias externas) conectado a `DisabledAwareNotificationMailer` y registrado en el contenedor compartido (`smtpClient`).
    - Mock de Active Directory bloqueado en producción y verificación automática de conexión LDAP al arrancar cuando `LDAP_ENABLED=true`.
    - Exchange de RabbitMQ centralizado (`inventoryapp-events`) y limpieza de caché extendida con `patterns: string[]` en `CacheClearer`.
    - Endpoint M2M para agente de inventario: `POST /api/v1/internal/inventory/sync` (`DeviceAgentSync`, protegido con `internalAuthMiddleware`).
    - Endpoint ligero `GET /api/v1/settings/monitoring-status` y bandera `monitoringEnabled` expuesta en los dashboards de monitoreo de `Device` y `Location` para mostrar avisos cuando el monitoreo está desactivado sin requerir `settings:read-list`.
    - Endurecimiento de `Auth` / `User`: validación de contraseña actual (no solo `passwordHistory`) y limpieza de bloqueo al reactivar; revocación del token temporal en `TokenDenylistService` y validación de estado `ACTIVE` en `UserForceChangePassword`; lógica unificada de expiración por día (`User.isPasswordExpiredAt` compartida con `ensurePasswordNotExpired`); parámetro opcional `resetPassword?: boolean` (default `true`) en `PATCH /api/v1/users/reactivate`; cobertura de pruebas unitarias de los 13 servicios de `User`.
- **Gobernanza de Permisos y Cumplimiento de Antivirus (Opción C):**
    - Limpieza del seeder `20261230000100` para eliminar políticas plantilla comodín (`role_id`/`cargo_id`/`unidad_id` en `null`).
    - Nuevo seeder `20261231000100` con 8 grupos departamentales modulares (RRHH, Seguridad de Datos, Logística, Redes y Auditoría) y 4 claves `SECURITY_ANTIVIRUS_*` en `settings` (sin crear `access_policies` globales).
    - Bandeja en vivo `GET /api/v1/software-assignments/pending-devices` (subconsulta `NOT EXISTS`, búsqueda con `CAST(ip_address AS TEXT)`, filtro ABAC `allowedCategoryIds`) y automatización vía RabbitMQ: `CreateAntivirusTaskOnDeviceDeployed` (crea tarea `[Antivirus]` `TEAM`/`HIGH` idempotente, omitida en importación masiva con `suppressSecurityAlert: true`) y `CompleteAntivirusTaskOnSoftwareAssigned` (autocierre al registrar antivirus).
- **Integración Frontend Completada:**
    - Sugerencias KB en creación/detalle de tickets (`GET /tickets/suggestions` y `/:id/suggestions`), botones de limpieza de caché por `patterns`, vista/flujo de cumplimiento de antivirus y migración a `POST /api/v1/auth/refresh-token`.
- **Auditoría de Seguridad Backend (#1–#11) — Cerrada (ene 2027):**
    - **Autenticación y sesiones (#1, #2, #3, #5, #9):** revocación real de `accessToken` Bearer y cookies con opciones coincidentes en logout; `loginLimiter` (5/15m, `skipSuccessfulRequests`), `changeExpiredPasswordLimiter` (10/15m) y `refreshTokenLimiter` (30/15m); rotación real de `refreshToken` y eliminación de `GET /auth/refresh-token`; fijación de `algorithms: ['HS256']`, `issuer: 'SoporteTecnicoBNC'` e `iat` entero en JWT; revocación global de sesiones por usuario (`denylist:user:<id>`) al deshabilitar, desactivar, resetear/cambiar clave o actualizar rol/tipo; soporte opcional _fail-closed_ (`DENYLIST_FAIL_CLOSED`).
    - **LDAP, `config/index.ts`, CORS y Swagger (#6, #7):** filtro `LDAP_SEARCH_FILTER` por defecto compatible con LLDAP y AD (`uid`, `sAMAccountName`, `userPrincipalName`, `mail`); eliminación de contraseñas/secretos/dominio corporativo hardcodeados en `config/index.ts` con `assertProductionSecrets` reforzado (≥ 32 chars, `INTERNAL_SHARED_SECRET` y contraseñas de infraestructura); exclusión de `localhost`/`127.0.0.1`/`mandev` en CORS de producción; Swagger UI deshabilitado por defecto en producción (`ENABLE_SWAGGER`).
    - **Firma pública, Excel y utilidades (#4, #10, #11):** `publicClientMiddleware` con `timingSafeEqual`, red privada RFC1918 por defecto (`PUBLIC_SIGNATURE_RESTRICT_PRIVATE_NETWORK`), modo opcional estricto contra `locations.subnet` + `PUBLIC_SIGNATURE_EXTRA_CIDRS`, `publicSignatureLimiter` (20/15m), validación estricta de `:identifier`, `404` uniforme y flag `PUBLIC_SIGNATURE_INCLUDE_PHONE` en `settings` (seeder `20270101000100-add_public_signature_settings.js`); sanitización anti-inyección de fórmulas en `ExcelExporter`; validación `net.isIP()` en `PingService`; cabecera `X-Content-Type-Options: nosniff` en `ManualDownloadController`.
- **Operaciones, Demo/Portafolio, Limpieza de Seeders y Nuevas Categorías (ene 2027):**
    - **Agente liviano de Inventario (Windows / PowerShell):** `scripts/agent/sync-inventory-agent.ps1` + guía de despliegue por GPO / Tarea Programada (`docs/inventory-agent.md`) enviando cambios a `POST /api/v1/internal/inventory/sync` con token M2M.
    - **Seeder de Demo / Portafolio:** `scripts/demo/seed-demo-data.js` (`pnpm run seed:demo`) y guía (`docs/demo-seed.md`) con datos ficticios/genéricos listos para entornos de demostración o portafolio sin datos reales de la empresa.
    - **Endurecimiento de Nginx:** `templates/nginx.conf.template` y `templates/nginx-windows-native.conf.example` (soporte para preservar IP real en despliegues Windows).
    - **Limpieza de seeders legados:** eliminados 120 archivos de seeders de datos reales/parches históricos, 8 subcarpetas de datos no usadas (140 archivos) y 5 archivos huérfanos en subcarpetas conservadas; permanecen únicamente los 52 seeders de catálogos base, permisos, configuración y módulos modernos (más el nuevo seeder de categorías).
    - **Nuevas categorías `Televisores` y `UPS`:** `CategoryValues.TELEVISORES = '26'` (bajo `MainCategoryList.SCREENS = '2'`, compartiendo `model_monitors` con `MonitorScreenSize` ampliado a `11–120"` y permitido como periférico opcional en `DeviceConsistencyValidator`), `CategoryValues.UPS = '27'` (bajo nueva `MainCategoryList.POWER = '6': 'Energía y Respaldo'`, sin sub-tabla dedicada), `CategoryName.MIN_LENGTH` ajustado a `3` y seeder idempotente `20270101000200-add_televisores_and_ups_categories.js`.
    - **Nuevas categorías `Redes y Telecomunicaciones` y documentación operativa (ene 2027):** nueva `MainCategoryList.NETWORK = '7'` (`Redes y Telecomunicaciones`) con `SWITCHES` (`'28'`), `ROUTERS` (`'29'`), `ACCESSPOINTS` (`'30'`) y `TELEFONOSVOIP` (`'31'`), seeder idempotente `20270102000100-add_network_categories.js`, seeder `20270102000200-split_ticket_claim_permission_group.js` (separa `tickets:claim` en el grupo opcional `Auto-asignación de Tickets`), pruebas unitarias y guías dedicadas [permissions-guide.md](permissions-guide.md) y [tickets-guide.md](tickets-guide.md) (enlazadas desde [docs/README.md](README.md)).

---

## Próximos Entregables de Código

### 1. Empaquetado Portafolio / Distribución y Baseline Limpio de Migraciones

- **Conservar intactas las migraciones actuales de producción** (`migrations/` y `sequelize_meta`), para no romper despliegues existentes.
- **Generar una línea base consolidada** para instalaciones nuevas, demos o portafolio: `schema/baseline.sql` (o `00000000000000-initial-schema.js`) obtenida vía `pg_dump --schema-only` desde `inventory_test`, combinada con los `53` seeders de catálogos base ya depurados y `pnpm run seed:demo`.
- **Convivencia segura mediante bootstrap condicional:** un script de inicialización que, al detectar una base de datos vacía, aplique el baseline y marque las migraciones históricas como ejecutadas en `SequelizeMeta` (evitando encadenar decenas de parches en instalaciones limpias, mientras producción sigue aplicando migraciones incrementales).
- **Wizard o script de primer arranque (`init-admin`):** creación guiada del usuario administrador inicial sin credenciales hardcodeadas.

### 2. Roadmap de Evolución hacia Producto Comercial tipo GLPI

- **Pilar 1 — White-labeling y Multi-tenancy:**
    - Extraer constantes corporativas restantes (`issuer: 'SoporteTecnicoBNC'`, referencias de dominio, país, moneda y catálogos geográficos locales) a variables de entorno o `settings`.
    - Marca personalizable por instancia (logo, paleta de colores, nombre de plataforma, dominio de correo).
    - Soporte opcional de `tenant_id` / organizaciones aisladas (por fila con filtros/RLS o por esquema) si se ofrece como SaaS.
- **Pilar 2 — CMDB Completa y Ciclo de Vida Financiero:**
    - Gestión de proveedores, contratos (mantenimiento, soporte, alquiler, leasing), garantías con alertas de vencimiento, órdenes de compra, facturas/costos y depreciación.
    - Relaciones genéricas N:M entre activos para modelar dependencias de servicio (ej. aplicación → servidor → switch → UPS).
    - Sub-entidades técnicas para infraestructura de red y energía (`model_ups` con capacidad VA, baterías y tomas; switches, routers, APs, racks/patch panels).
- **Pilar 3 — Inventario Automatizado Multiplataforma y Red:**
    - Agente liviano multiplataforma (Windows, Linux, macOS — en Go/Rust o scripts PowerShell/Bash) con recolección periódica de hardware, software instalado y estado de antivirus/parches.
    - Descubrimiento de red vía SNMP (impresoras con contador de páginas/tóner, switches, routers, UPS).
    - Cola de reconciliación automática con reglas de confianza antes de sobrescribir activos.
- **Pilar 4 — ITSM Avanzado (más allá de Tickets básicos):**
    - Separación formal de Incidentes, Peticiones, **Problemas** (análisis de causa raíz vinculado a `KnownError`) y **Cambios / CAB** (evaluación de riesgo, ventanas de mantenimiento y aprobaciones multinivel).
    - Múltiples activos impactados por ticket.
    - Ingesta de correo entrante (IMAP / Microsoft Graph) para abrir y responder tickets por email.
    - Portal de autoservicio personalizable con formularios dinámicos por plantilla, reportes programados (PDF/Excel) y webhooks / API pública con API Keys.
- **Pilar 5 — Identidad Empresarial, Observabilidad e Internacionalización:**
    - SSO moderno (OIDC / OAuth2 / SAML 2.0: Microsoft Entra ID, Google Workspace, Keycloak) además de LDAP.
    - Internacionalización (`i18n`, ES/EN) y zona horaria / calendario de feriados configurable por organización o región.
    - Observabilidad con métricas Prometheus / OpenTelemetry, logs estructurados JSON con `correlationId` y despliegue "turnkey" con Docker Compose / Helm.

### 3. Estrategia Recomendada para Unificar el Repositorio con el Frontend (Monorepo)

- **Estructura recomendada (`pnpm workspaces` + `Turborepo` opcional):**

```text
inventario-platform/
├── apps/
│   ├── backend/        # API Express + Worker de monitoreo + Migraciones/Seeders
│   └── frontend/       # Aplicación web (React/Vite/Next)
├── packages/
│   ├── shared/         # Constantes/Enums (CategoryValues, MainCategoryList, permisos, estados), DTOs y tipos TS compartidos
│   └── api-client/     # (Opcional) Cliente tipado generado desde OpenAPI/Swagger
├── infra/              # docker-compose.yml unificado, Nginx, scripts de backup y agente
├── docs/               # Documentación de arquitectura, despliegue y roadmap unificado
└── pnpm-workspace.yaml
```

- **Ventajas para producto y portafolio:**
    - **Fuente única de verdad:** elimina la desincronización manual entre backend y frontend (`CategoryValues`, `MainCategoryList`, permisos, rangos como `MonitorScreenSize`, estados y DTOs).
    - **Commits atómicos y PRs sincronizados:** una nueva funcionalidad o categoría se cambia, prueba y versiona en un solo PR con CI cruzado.
    - **Despliegue y demo con un solo comando:** `docker compose up` levanta Postgres, Redis, RabbitMQ, Mongo, Backend, Worker, Frontend y Nginx desde un mismo repositorio.
- **Migración sin perder historial Git:**
    - Crear un repositorio raíz (o promover uno) y fusionar ambos historiales reubicando cada proyecto en `apps/backend` y `apps/frontend` mediante `git filter-repo --to-subdirectory-filter` (recomendado) o `git subtree add --prefix=apps/frontend`.
    - Configurar `pnpm-workspace.yaml`, scripts raíz (`dev`, `build`, `lint`, `typecheck`, `test`) y filtros en CI (`pnpm --filter backend ...`, `pnpm --filter frontend ...`) para ejecutar solo lo afectado.
    - Extraer código a `packages/shared` de forma gradual (empezando por enums de categorías, permisos y tipos de paginación/filtros) sin reescribir ambos proyectos de golpe.
- **Alternativa Polyrepo (cuándo mantenerlos separados):**
    - Solo si equipos distintos requieren permisos de repositorio separados o ciclos de release independientes; en ese caso, publicar `@inventario/shared` como paquete privado o generar el cliente desde OpenAPI para evitar duplicación.
- **Orden sugerido:** estabilizar primero la puesta en producción actual y ejecutar los seeders pendientes; después realizar la unificación en monorepo como punto de partida de la v2 (producto / portafolio).

### 4. Opcional

- **Respaldo / importación histórica desde SharePoint (`uploads/Items.json`):** script idempotente si se decide archivar o migrar tickets antiguos.

---

## Pendientes Operativos del Administrador (fuera de código)

- Ejecutar `pnpm seed:all` (incluyendo `20261230000100`, `20261231000100`, `20270101000100-add_public_signature_settings.js`, `20270101000200-add_televisores_and_ups_categories.js`, `20270102000100-add_network_categories.js` y `20270102000200-split_ticket_claim_permission_group.js`), limpiar caché (`authz:*` y categorías/marcas) desde la UI si aplica, asignar los grupos modulares y configurar `SECURITY_ANTIVIRUS_*` / `PUBLIC_SIGNATURE_INCLUDE_PHONE` en `settings`.
- Habilitar `LDAP_ENABLED=true` con el AD corporativo y `MAIL_NOTIFICATIONS_ENABLED=true` con `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_EMAIL`, `SMTP_PASSWORD` (rotar la App Password de Gmail de pruebas que estuvo antes en `config/index.ts`).
- Programar la sincronización diaria (03:00 AM) hacia el NAS o servidor externo con [sync-offsite.sh](../scripts/backup/sync-offsite.sh) (modo Pull recomendado) o [sync-offsite.ps1](../scripts/backup/sync-offsite.ps1) según [docs/backups.md](backups.md).
- Resguardar `.env.prod` y `TODO_ENCRYPTION_KEY` en una bóveda segura separada de `./backups` (KeePassXC, Vaultwarden o `env.prod.enc` cifrado con OpenSSL).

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
    - Job periódico `TicketSlaAndAutoCloseJob` (evaluación `ON_TRACK -> AT_RISK -> BREACHED`, autocierre de tickets `RESOLVED`, alertas best-effort por correo y trigger manual `POST /api/v1/tickets/jobs/run-sla-check` protegido con `tickets:run-jobs`).
    - Dashboard de métricas `GET /api/v1/tickets/dashboard` (totales, SLA compliance, CSAT, FCR, tiempo promedio de resolución y desgloses por estado, prioridad, área, unidad y top plantillas).
- **Extensiones Post-Fase 4 de Tickets (completadas):**
    - Enrutamiento por categoría, regla `allowSelfClaim` por plantilla, restricción de misma unidad y endpoints seguros de contexto (`/tickets/context/*`).
    - Perfil `Helpdesk Nivel 1` ajustado a modo triage y seguimiento (sin resolver, cerrar, cancelar ni cambiar `priority`) + permiso `tickets:run-jobs`.
    - Sugerencias automáticas de Base de Conocimiento (`GET /api/v1/tickets/suggestions` y `GET /api/v1/tickets/:id/suggestions` via `TicketKnowledgeSuggestionsFinder`), notificaciones RabbitMQ y ocurrencias de `KnownError`.
    - Pruebas de integración reales contra PostgreSQL (`inventory_test`) para catálogo/tickets, bandeja antivirus y tareas automáticas.

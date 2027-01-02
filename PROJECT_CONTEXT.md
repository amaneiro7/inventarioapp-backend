# Contexto del Proyecto — Backend Inventario & Mesa de Ayuda

**Última actualización:** 2027-01-02  
**Rama principal:** `master`

Este documento resume el estado técnico actual del repositorio para retomar el trabajo rápidamente desde cualquier equipo o nueva conversación.

---

## 1. Arquitectura y Stack

- **Estilo:** Monolito Modular con DDD / Arquitectura Hexagonal (`src/Contexts/<BoundedContext>` + `src/apps/`).
- **Runtime / Framework:** Node.js + TypeScript + Express 5 + Awilix (contenedor DI estricto).
- **Persistencia y Mensajería:**
    - **PostgreSQL (Sequelize):** Base de datos principal (modelos, asociaciones, migraciones y seeders en `src/Contexts/Shared/infrastructure/persistance/Sequelize/`).
    - **Redis:** Caché con invalidación granular por clave o patrón (`CacheClearer`).
    - **RabbitMQ:** Bus de eventos (`EventBus`) con exchange centralizado (`inventoryapp-events`).
    - **MongoDB:** Respaldo / Failover resiliente (`MongoClientFactory`).
- **Procesos:**
    - API HTTP principal (`InventarioBackendApp`).
    - Worker independiente de monitoreo (`src/apps/MonitoringApp/monitoring-app.ts` / `MonitoringApp.ts`).

---

## 2. Módulos y Funcionalidades Completadas

### Seguridad, Identidad y Acceso

- Autenticación JWT (`HS256`, `issuer: 'SoporteTecnicoBNC'`, `iat` entero) + rotación de Refresh Token (`POST /api/v1/auth/refresh-token`, alias `GET` eliminado) + `TokenDenylistService` (revocación de `accessToken` Bearer en logout, revocación global por usuario `denylist:user:<id>` en cambios sensibles y flag `DENYLIST_FAIL_CLOSED`).
- Rate limiting dedicado en autenticación y firma pública (`loginLimiter`, `changeExpiredPasswordLimiter`, `refreshTokenLimiter`, `publicSignatureLimiter`).
- `config/index.ts` sin credenciales/secretos/dominio corporativo hardcodeados (`assertProductionSecrets` valida longitud ≥ 32 chars, `INTERNAL_SHARED_SECRET` y contraseñas de infraestructura); CORS excluye `localhost`/`127.0.0.1`/`mandev` en producción y Swagger UI deshabilitado por defecto en producción (`ENABLE_SWAGGER`).
- Endpoint público de firma endurecido (`timingSafeEqual`, red privada RFC1918 por defecto con modo estricto opcional por `locations.subnet`, `404` uniforme y flag `PUBLIC_SIGNATURE_INCLUDE_PHONE` en `settings`).
- Sanitización contra inyección de fórmulas en `ExcelExporter`, validación `net.isIP()` en `PingService` y `X-Content-Type-Options: nosniff` en `ManualDownloadController`.
- Integración Active Directory / LDAP (`LdapActiveDirectoryService`) con filtro por defecto compatible con LLDAP y AD (`uid`, `sAMAccountName`, `userPrincipalName`, `mail`) y verificación de conexión al arrancar cuando `LDAP_ENABLED=true`.
- Mock de AD bloqueado en producción (`MockActiveDirectoryService`).
- Control de acceso RBAC/ABAC (`AccessControl`): limpieza de políticas comodín en `null` en `20261230000100-seed_helpdesk_profiles_and_policies.js` y **8 grupos departamentales modulares** en `20261231000100-seed_department_permission_groups.js` (RRHH, Seguridad de Datos, Logística, Redes y Auditoría, sin crear `access_policies` globales).
- Detección de IP real detrás de proxy (`getClientIp` + `TRUST_PROXY`).

### Inventario y Monitoreo

- `Device`, `parentDeviceId` (periféricos/monitores vinculados a equipo), control de concurrencia optimista (`version`).
- Jerarquía de Sistemas Operativos (`OperatingSystemFamily` + `OperatingSystemVersion`) y filtro por OS en `DeviceEvaluation`.
- **Módulo de `Software`, `SoftwareProfile` y Cumplimiento Antivirus (Opción C):**
    - Bandeja en vivo `GET /api/v1/software-assignments/pending-devices` (`PendingSoftwareDevicesFinder`, subconsulta `NOT EXISTS`, búsqueda `CAST(ip_address AS TEXT)` y filtro ABAC `allowedCategoryIds`).
    - Automatización RabbitMQ: `CreateAntivirusTaskOnDeviceDeployed` (tarea `TEAM`/`HIGH` con prefijo `[Antivirus]` en la unidad de Seguridad al crear/activar equipo sin antivirus, omitida en importación masiva con `suppressSecurityAlert: true`) y `CompleteAntivirusTaskOnSoftwareAssigned` (autocierre al asignar antivirus).
    - 4 claves configurables `SECURITY_ANTIVIRUS_*` en `settings` (grupo `security_compliance`).
- Monitoreo de `Device` y `Location` en worker independiente con registro histórico de `Uptime`, dashboards globales (`targetLabel`), endpoint ligero `GET /api/v1/settings/monitoring-status` y bandera `monitoringEnabled` en dashboards de monitoreo.
- `Location` con ordenamiento geográfico completo (`siteId`, `cityId`, `stateId`, `regionId`, `administrativeRegionId`) usando `subQuery: false`, filtro `EXISTS`/`NOT EXISTS` para `ispLinkId` e hidratación paginada por lote de `ispLinks` en `SequelizeLocationRepository`, además de scripts CLI de sincronización y cierre de agencias BNC (`pnpm run locations:sync-bnc`, `pnpm run locations:close-missing`).
- Endpoint M2M para agente de inventario: `POST /api/v1/internal/inventory/sync` (protegido con `internalAuthMiddleware`, actualiza solo campos modificados: `ipAddress`, `macAddress`, `computerName`, `memoryRamCapacity`, `employeeId`) y agente liviano PowerShell (`scripts/agent/sync-inventory-agent.ps1`, guía en `docs/inventory-agent.md`).
- **Nuevas categorías `Televisores` (`'26'`), `UPS` (`'27'`) y `Redes y Telecomunicaciones` (`'28'`–`'31'`):** `Televisores` bajo `MainCategoryList.SCREENS = '2'` (comparte `model_monitors` con `MonitorScreenSize` de `11–120"` y es periférico opcional en `DeviceConsistencyValidator`), `UPS` bajo `MainCategoryList.POWER = '6': 'Energía y Respaldo'` (seeder `20270101000200-add_televisores_and_ups_categories.js`), y `Switches` (`'28'`), `Routers` (`'29'`), `Access Points` (`'30'`), `Teléfonos VoIP` (`'31'`) bajo `MainCategoryList.NETWORK = '7': 'Redes y Telecomunicaciones'` (seeder `20270102000100-add_network_categories.js`).
- **Documentación Técnica Empresarial (`docs/README.md`):** guías de arquitectura, esquema ER, lógica de negocio, API, permisos RBAC/ABAC (`docs/permissions-guide.md`) y gestor de tickets ESM (`docs/tickets-guide.md`).
- **Limpieza de seeders legados y Demo/Portafolio:** eliminados 120 seeders de datos reales/parches históricos, 8 subcarpetas (140 archivos) y 5 archivos huérfanos; conservados solo 52 seeders base/catálogos/permisos/módulos modernos (+ `20270101000200`). Seeder ficticio de demostración en `scripts/demo/seed-demo-data.js` (`pnpm run seed:demo`, `docs/demo-seed.md`) y plantillas de Nginx endurecidas (`templates/nginx.conf.template`, `templates/nginx-windows-native.conf.example`).

### Mesa de Ayuda (Tickets), Knowledge Base y Tareas

- **Tickets:** Ciclo de vida completo, enrutamiento automático (`TicketRoutingEngine`), SLA por horario laboral (`BusinessHoursSlaCalculator`), auto-cierre, eventos RabbitMQ y notificaciones.
- **Knowledge Base:** `Manual` y `KnownError` (con ocurrencias y vinculación a tickets).
- **Sugerencias KB en Tickets:** `GET /api/v1/tickets/suggestions` y `GET /api/v1/tickets/:id/suggestions` (`TicketKnowledgeSuggestionsFinder`).
- **To-Do / Tareas (`Todo`)** y **Envíos (`Shipment`)**.
- **Dashboards:** Device, Software, Shipment, KnowledgeBase, Ticket, Global Uptime y History.
- **Notificaciones por correo:** `DisabledAwareNotificationMailer` + `SmtpClient` (cliente SMTP nativo `net`/`tls` sin dependencias externas; inactivo si `MAIL_NOTIFICATIONS_ENABLED=false`).
- **Caché:** Limpieza por claves o `patterns: string[]` desde `cache_clear.controller.ts`.
- **Pruebas:** Suite unitaria/HTTP completa con Jest + pruebas de integración reales contra PostgreSQL (`inventory_test`, `pnpm run test:db`) cubriendo asociaciones, concurrencia optimista, `HistoryDashboard`, `SoftwareAssignment`/`SoftwareProfile`, bandeja y tareas automáticas de Antivirus y ciclo completo de `Tickets`.

---

## 3. Pendiente / Próximo Roadmap

1. **Activación en Producción (cuando haya autorización):**
    - Ejecutar `pnpm seed:all` (`20261230000100`, `20261231000100`, `20270101000100`, `20270101000200`, `20270102000100` y `20270102000200-split_ticket_claim_permission_group.js`), asignar los grupos modulares desde la UI, limpiar caché `authz:*` si aplica y configurar `SECURITY_ANTIVIRUS_*` / `PUBLIC_SIGNATURE_INCLUDE_PHONE` en `settings`.
    - Habilitar `LDAP_ENABLED=true` con las credenciales/servidor AD corporativo.
    - Habilitar `MAIL_NOTIFICATIONS_ENABLED=true` y configurar `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_EMAIL`, `SMTP_PASSWORD`.
    - Activar feature flags de Tickets / LDAP en el frontend y programar sincronización 3-2-1 de backups.
2. **Despliegue de Agente de Inventario:**
    - Desplegar `scripts/agent/sync-inventory-agent.ps1` mediante GPO / Tarea Programada según `docs/inventory-agent.md` (opcionalmente reportando estado del antivirus).
3. **Evolución Producto / Portafolio (detallado en `docs/roadmap.md`):**
    - **Baseline limpio de migraciones:** mantener intacto `migrations/` de producción y generar `schema/baseline.sql` (o migración consolidada vía `pg_dump --schema-only`) + bootstrap `init-admin` para instalaciones nuevas, demos o portafolio.
    - **Evolución hacia producto tipo GLPI (5 pilares):** white-labeling y multi-tenancy, CMDB financiera (proveedores, contratos, garantías, costos, relaciones N:M, `model_ups`/red), agente multiplataforma + SNMP, ITSM avanzado (Problemas, Cambios/CAB, múltiples activos por ticket, correo entrante, webhooks/API Keys) y SSO OIDC/SAML + `i18n` + observabilidad.
    - **Unificación con Frontend (Monorepo recomendado):** consolidar ambos repos bajo `pnpm workspaces` (`apps/backend`, `apps/frontend`, `packages/shared`, `infra/`, `docs/`) preservando el historial Git con `git filter-repo` o `git subtree` para eliminar desincronización de enums/DTOs y desplegar todo con un solo `docker compose up` (ejecutar tras estabilizar la puesta en producción actual).
4. _(Opcional)_ **Histórico SharePoint (`uploads/Items.json`):**
    - Script idempotente para archivar o migrar casos antiguos si se decide incorporarlos.

_(Los pendientes de integración frontend — sugerencias KB en tickets, limpieza de caché por `patterns` y vista/flujo de Antivirus — ya fueron completados.)_

---

## 4. Comandos de Verificación

```powershell
pnpm run lint            # oxlint (0 warnings / 0 errors)
pnpm exec tsc --noEmit   # Verificación de tipos TypeScript
pnpm run build           # Compilación a dist/
pnpm test                # Suite unitaria e integración HTTP con Jest
$env:POSTGRES_PORT="5430"; pnpm run test:db   # Integración real contra PostgreSQL (inventory_test)
```

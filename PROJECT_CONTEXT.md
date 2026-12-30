# Contexto del Proyecto — Backend Inventario & Mesa de Ayuda

**Última actualización:** 2026-12-30  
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

- Autenticación JWT + Refresh Token + Token Denylist.
- Integración Active Directory / LDAP (`LdapActiveDirectoryService`) con verificación de conexión al arrancar cuando `LDAP_ENABLED=true`.
- Mock de AD bloqueado en producción (`MockActiveDirectoryService`).
- Control de acceso RBAC/ABAC (`AccessControl`), políticas y seeder de perfiles Helpdesk (`20261230000100-seed_helpdesk_profiles_and_policies.js`: Helpdesk N1, Helpdesk N1 Plantillas, Seguridad, Soporte, Portal básico, Dashboard).
- Detección de IP real detrás de proxy (`getClientIp` + `TRUST_PROXY`).

### Inventario y Monitoreo

- `Device`, `parentDeviceId` (periféricos/monitores vinculados a equipo), control de concurrencia optimista (`version`).
- Jerarquía de Sistemas Operativos (`OperatingSystemFamily` + `OperatingSystemVersion`) y filtro por OS en `DeviceEvaluation`.
- Módulo de `Software` y `SoftwareProfile`.
- Monitoreo de `Device` y `Location` en worker independiente con registro histórico de `Uptime` y dashboards globales (`targetLabel`).
- Endpoint M2M para agente de inventario: `POST /api/v1/internal/inventory/sync` (protegido con `internalAuthMiddleware`, actualiza solo campos modificados: `ipAddress`, `macAddress`, `computerName`, `memoryRamCapacity`, `employeeId`).

### Mesa de Ayuda (Tickets), Knowledge Base y Tareas

- **Tickets:** Ciclo de vida completo, enrutamiento automático (`TicketRoutingEngine`), SLA por horario laboral (`BusinessHoursSlaCalculator`), auto-cierre, eventos RabbitMQ y notificaciones.
- **Knowledge Base:** `Manual` y `KnownError` (con ocurrencias y vinculación a tickets).
- **Sugerencias KB en Tickets:** `GET /api/v1/tickets/suggestions` y `GET /api/v1/tickets/:id/suggestions` (`TicketKnowledgeSuggestionsFinder`).
- **To-Do / Tareas (`Todo`)** y **Envíos (`Shipment`)**.
- **Dashboards:** Device, Software, Shipment, KnowledgeBase, Ticket, Global Uptime y History.
- **Notificaciones por correo:** `DisabledAwareNotificationMailer` + `SmtpClient` (cliente SMTP nativo `net`/`tls` sin dependencias externas; inactivo si `MAIL_NOTIFICATIONS_ENABLED=false`).
- **Caché:** Limpieza por claves o `patterns: string[]` desde `cache_clear.controller.ts`.

---

## 3. Pendiente / Próximo Roadmap

1. **Activación en Producción (cuando haya autorización):**
    - Habilitar `LDAP_ENABLED=true` con las credenciales/servidor AD corporativo.
    - Habilitar `MAIL_NOTIFICATIONS_ENABLED=true` y configurar `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_EMAIL`, `SMTP_PASSWORD`.
    - Activar feature flags de Tickets / LDAP en el frontend.
2. **Integración Frontend pendiente:**
    - Consumir `GET /api/v1/tickets/suggestions` y `GET /api/v1/tickets/:id/suggestions` en los formularios de creación y detalle de ticket.
    - Botones rápidos de limpieza de caché usando `patterns`.
3. **Agente de Inventario:**
    - Construir/desplegar script liviano en los equipos enviando reportes periódicos a `POST /api/v1/internal/inventory/sync` con el token interno M2M.
4. **Portafolio / Producto:**
    - Crear seeders con datos genéricos de demostración (sin datos reales de la empresa) para despliegue público o portafolio.

---

## 4. Comandos de Verificación

```powershell
pnpm exec tsc --noEmit   # Verificación de tipos TypeScript
pnpm test                # Suite completa de Jest
pnpm run build           # Compilación a dist/
```

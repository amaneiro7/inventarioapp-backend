# Lógica de Negocio y Reglas de Dominio

Este documento resume las reglas e invariantes clave implementadas en los casos de uso y entidades de dominio. Sirve como referencia funcional tanto para desarrolladores como para responsables de soporte y auditoría.

---

## 1. Identidad, Autenticación y Control de Acceso (RBAC/ABAC)

### Separación `Employee` vs `User`

- **`Employee`** representa exclusivamente la ficha laboral (`type`: `regular`, `contractor`, `apprentice`, `generic`), vinculada a `Unidad` y `Cargo`.
- **`User`** representa la cuenta de acceso al sistema (`userType`: `STAFF | PORTAL | SYSTEM`).
- **Reglas de autenticación:**
    - `PORTAL`: solo puede ingresar por LDAP / Active Directory (bloqueado en login/refresh local). Puede ser creado automáticamente mediante **JIT Provisioning** en el primer login LDAP con rol `8: Portal`.
    - `STAFF`: usuario operativo de la plataforma; puede ser promovido desde `PORTAL` vía `CreateUserFromEmployee`.
    - `SYSTEM`: cuentas técnicas/locales (bloqueadas en login LDAP).
- **Seguridad de contraseñas y sesiones:**
    - Validación de contraseña actual y de historial (`passwordHistory`) al cambiar clave; expiración unificada por día (`User.isPasswordExpiredAt`).
    - Al reactivar un usuario se limpia el bloqueo previo; `PATCH /api/v1/users/reactivate` acepta `resetPassword?: boolean` (por defecto `true`).
    - Cualquier cambio crítico (deshabilitar, desactivar, resetear/cambiar clave, cambiar rol o `userType`) revoca todas las sesiones activas del usuario mediante `denylist:user:<id>` en Redis.

### Políticas de Acceso (`AccessPolicy`)

- Se evalúan permisos efectivos combinando `roleId`, `cargoId` y `unidadId` (ordenados por `priority`), enlazados a `PermissionGroup` → `Permission`.
- **`allowedCategoryIds` (ABAC):** restringe qué categorías de dispositivos puede ver/operar un usuario en listados, dashboards, `History` y bandejas (ej. Antivirus). Se expone en `GET /api/v1/auth/me/permissions`.
- Las políticas se cachean en Redis bajo `authz:*` y se invalidan automáticamente ante eventos de cambio en `AccessPolicy`, `PermissionGroup` o `Permission`.
- **Seguridad:** se retiraron las políticas comodín con `role_id`, `cargo_id` y `unidad_id` en `null`; los permisos departamentales se agrupan en 8 grupos modulares (RRHH, Seguridad de Datos, Logística, Redes, Auditoría) que el administrador asigna explícitamente.

---

## 2. Inventario (`Device`), Consistencia y Periféricos

### Reglas de `DeviceConsistencyValidator`

- **Serial:** obligatorio para modelos no genéricos (`generic === false`).
- **Estatus vs Ubicación (`TypeOfSite`):**
    - Estatus operativos (`INUSE`, `PRESTAMO`, `CONTINGENCIA`, `GUARDIA`, `DISPONIBLE`, `JORNADA`) **no** pueden ubicarse en un almacén (`ALMACEN`).
    - Estatus `INALMACEN` **solo** puede ubicarse en un `ALMACEN`.
    - Estatus `DESINCORPORADO` **no** puede tener ubicación (`locationId === null`).
- **Estatus vs Empleado:**
    - `PRESTAMO`, `CONTINGENCIA` y `GUARDIA` exigen un empleado asignado.
    - `DISPONIBLE`, `JORNADA`, `INALMACEN`, `PORDESINCORPORAR` y `DESINCORPORADO` no pueden tener empleado asignado.
- **Número de Stock (`stockNumber`):** solo permitido en estatus `INALMACEN` o `PORDESINCORPORAR`.
- **Jerarquía Padre / Periféricos (`parentDeviceId`):**
    - Un dispositivo no puede ser padre de sí mismo.
    - Solo equipos de cómputo (`COMPUTADORAS`, `SERVIDORES`, `LAPTOPS`, `ALLINONE`) pueden ser padres.
    - Solo categorías incluidas en `PERIPHERAL_CATEGORIES` (monitores, **televisores**, impresoras, teclados, mouses, webcams, docking, micrófonos, cornetas, lápices ópticos, convertidores VGA/HDMI, cables USB, cámaras) pueden ser periféricos. `UPS` es independiente y no se vincula como periférico de PC.
    - Ni padre ni periférico pueden estar en `INALMACEN`, `PORDESINCORPORAR` o `DESINCORPORADO`.
    - Empleado y ubicación del periférico deben coincidir con los del padre. Al cambiar el padre, `SyncPeripheralsOnParentDeviceChanged` propaga los cambios a sus periféricos.
- **Categorías `Televisores` (`26`), `UPS` (`27`) y Redes y Telecomunicaciones (`28`–`31`):**
    - `Televisores` pertenece a `Pantallas y Displays` (`2`) y comparte `model_monitors` con rango `11–120"` (`MonitorScreenSize`).
    - `UPS` pertenece a la categoría principal `Energía y Respaldo` (`6`) como modelo/dispositivo genérico sin sub-tabla dedicada.
    - `Switches` (`28`), `Routers` (`29`), `Access Points` (`30`) y `Teléfonos VoIP` (`31`) pertenecen a `Redes y Telecomunicaciones` (`7`) como dispositivos independientes (no permitidos como periféricos de PC).
- **Campos inmutables:** ciertas propiedades críticas de `Device` y `Employee` están protegidas por permisos específicos (`*:edit-immutable-fields`).

### Importación Masiva Asistida y Agente M2M

- **Importación Excel (`preview` → `apply`):**
    - Parser lee hoja `Data` y resume `Errores`.
    - Matchers inteligentes (`ImportNormalizer`): ubicación por código `Agencia (xxx)` (tolerante a acentos) con fallback por `IPAddress` vs `locations.subnet` (IPv4 `/24` y CIDR); procesadores por `numberModel` y colección/frecuencia; sistemas operativos (`Windows 10/11 <build>`, `Windows 7/8/8.1`); RAM y discos (mapeo de tamaños nominales comerciales).
    - Conserva `employeeId` cuando la columna `Usuario` viene vacía.
    - Memoriza homologaciones confirmadas en `import_aliases`.
    - Emite `suppressSecurityAlert: true` para no disparar ráfagas de tareas de antivirus en cargas masivas históricas.
- **Agente PowerShell M2M (`POST /api/v1/internal/inventory/sync`):** protegido con `internalAuthMiddleware`; actualiza únicamente campos modificados (`ipAddress`, `macAddress`, `computerName`, `memoryRamCapacity`, `employeeId`).

---

## 3. Software, Perfiles Estándar y Cumplimiento de Antivirus

- **Licencias (`SoftwareLicense`):** la asignación y desasignación (`SoftwareAssigner` / `SoftwareUnassigner`) controlan el cupo de asientos disponibles dentro de transacciones PostgreSQL para evitar sobreasignación concurrente.
- **Perfiles Estándar (`SoftwareProfile`):** definen software requerido/opcional por `Cargo` y `Category`. `DeviceSoftwareComplianceChecker` evalúa faltantes y `SoftwareProfileApplier` aplica de forma idempotente lo faltante.
- **Cumplimiento de Antivirus (Opción C):**
    - Bandeja en vivo `GET /api/v1/software-assignments/pending-devices` (subconsulta `NOT EXISTS`, búsqueda `CAST(ip_address AS TEXT)` y filtro ABAC `allowedCategoryIds`).
    - `CreateAntivirusTaskOnDeviceDeployed` crea automáticamente una tarea `[Antivirus]` (`TEAM`, prioridad `HIGH`) de forma idempotente en la unidad de Seguridad al desplegar/activar un equipo sin antivirus.
    - `CompleteAntivirusTaskOnSoftwareAssigned` cierra automáticamente la tarea al registrar la instalación del antivirus.
    - Configurado mediante 4 claves `SECURITY_ANTIVIRUS_*` en `settings`.

---

## 4. Mesa de Ayuda (Tickets ESM)

### Máquina de Estados

```mermaid
stateDiagram-v2
    [*] --> PENDING_APPROVAL : "Requiere aprobacion"
    [*] --> OPEN : "Sin aprobacion"

    PENDING_APPROVAL --> OPEN : "Aprobado"
    PENDING_APPROVAL --> CANCELLED : "Rechazado"

    OPEN --> IN_PROGRESS : "Tomado / Asignado"
    OPEN --> RESOLVED : "FCR (si aplica)"
    OPEN --> CANCELLED : "Cancelado / cancelAndClone"

    IN_PROGRESS --> WAITING_USER : "Pausa SLA"
    WAITING_USER --> IN_PROGRESS : "Reanuda SLA"
    IN_PROGRESS --> RESOLVED : "Resuelto"
    IN_PROGRESS --> CANCELLED : "Cancelado"

    RESOLVED --> CLOSED : "Cierre manual o Autocierre (+3 dias habiles)"
    RESOLVED --> IN_PROGRESS : "Reabierto"

    CLOSED --> [*]
    CANCELLED --> [*]
```

### Reglas Principales

- **Enrutamiento (`TicketRoutingEngine`):** asigna automáticamente área y unidad resolutora según plantilla/categoría y región o `AdministrativeRegion` del solicitante/ubicación (ej. Soporte Técnico Capital vs Occidente). Soporta redirección in-place o `cancelAndClone` para tickets muy mal creados.
- **SLA en horario hábil (`BusinessHoursSlaCalculator`):** calculado sobre horario laboral (`America/Caracas`). `TicketSlaAndAutoCloseJob` evalúa periódicamente transiciones `ON_TRACK → AT_RISK → BREACHED` y ejecuta el autocierre (`+3 días hábiles` tras `RESOLVED`).
- **Auto-asignación y triage:**
    - `allowSelfClaim` configurable por plantilla y restricción para no registrar casos hacia la propia unidad salvo permiso explícito.
    - Perfil **Helpdesk Nivel 1** en modo triage/seguimiento (sin resolver, cerrar, cancelar ni alterar `priority`).
- **Portal vs Consola TI:** notas internas ocultas al usuario de portal; encuestas **CSAT** con expiración de `+5 días hábiles`; adjuntos validados por _magic bytes_ (`JPG`, `PNG`, `WebP`, `PDF`, máx. 10 MB) con protección contra path traversal.
- **Base de Conocimiento:** sugerencias automáticas de `Manual` y `KnownError` al redactar o atender tickets (`TicketKnowledgeSuggestionsFinder`).

---

## 5. Otros Módulos y Reglas Transversales

- **To-Do / Tareas (`Todo`):**
    - Tareas `PRIVATE` con contenido cifrado en reposo (**AES-256-GCM**, clave `TODO_ENCRYPTION_KEY`).
    - Colas `TEAM` y `ASSIGNED` acotadas a la jerarquía de `Unidad` (salvo permiso `todos:manage-cross-unit`).
    - Carga masiva por dispositivos o Excel (límite de 300 registros por lote).
- **Knowledge Base (`Manual` y `KnownError`):**
    - Manuales en Markdown con adjunto PDF opcional (`X-Content-Type-Options: nosniff` en descarga).
    - Seguimiento de ocurrencias de `KnownError` vinculado a tickets.
- **Envíos (`Shipment`):**
    - Correlativo anual automático y snapshot inmutable de cada dispositivo enviado (`shipment_devices`).
- **Monitoreo y `Location`:**
    - Ordenamiento geográfico completo en `locations` (`siteId`, `cityId`, `stateId`, `regionId`, `administrativeRegionId`) con `subQuery: false` e hidratación paginada de `ispLinks`.
    - Bandera `monitoringEnabled` expuesta en `GET /api/v1/settings/monitoring-status` y en dashboards de monitoreo sin requerir permiso de administrador (`settings:read-list`).
- **Auditoría (`History`):**
    - Enriquecimiento polimórfico (`HistoryEnricher`) y filtrado ABAC estricto por `allowedCategoryIds` en listados y `HistoryDashboard`.
- **Firma Pública de Empleados:**
    - Acceso sin sesión de usuario, pero protegido por `publicClientMiddleware` (`timingSafeEqual`, red privada RFC1918 por defecto o modo estricto contra `locations.subnet`), `publicSignatureLimiter`, respuesta `404` uniforme y flag `PUBLIC_SIGNATURE_INCLUDE_PHONE` en `settings`.
- **Exportaciones y Correo:**
    - `ExcelExporter` (`write-excel-file`) sanitiza celdas contra inyección de fórmulas (`=`, `+`, `-`, `@`).
    - `DisabledAwareNotificationMailer` + `SmtpClient` nativo (`net`/`tls`) se mantiene en modo no-op cuando `MAIL_NOTIFICATIONS_ENABLED=false`.

# Guía del Gestor de Tickets (Mesa de Ayuda ESM)

Esta guía documenta el funcionamiento del módulo de **Tickets Multi-área (ESM)** en `src/Contexts/Ticket/`, cubriendo el catálogo de servicios, el motor de enrutamiento regional, la máquina de estados, el cálculo de SLA hábil, los permisos operativos y los endpoints principales.

---

## 1. Arquitectura del Catálogo de Servicios

```mermaid
flowchart LR
    Area["TicketArea (ej. TI, Infraestructura, Energia, Redes)"]
    Cat["TicketCategory (ej. Hardware, Software, Accesos)"]
    Tpl["TicketTemplate (SLA, prioridad, aprobacion, allowSelfClaim, checklist)"]
    Rule["TicketRoutingRule (Region / AdministrativeRegion -> Unidad resolutora)"]
    Tkt["Ticket (solicitud o incidente real)"]

    Area --> Cat
    Cat --> Tpl
    Tpl --> Rule
    Tpl --> Tkt
```

- **`TicketArea`:** dominio macro de atención (Tecnología, Redes, Energía, Servicios Generales, etc.).
- **`TicketCategory`:** agrupación funcional dentro de un área; también puede definir unidad resolutora por defecto.
- **`TicketTemplate`:** plantilla operativa que define:
    - Tipo (incidente o petición), prioridad base y **SLAs** (respuesta y resolución en horas hábiles).
    - **`requiresApproval`:** si el ticket nace en `PENDING_APPROVAL` o directamente en `OPEN`.
    - **`allowSelfClaim`:** si los técnicos pueden tomar el caso solos (`true`) o si exige asignación por coordinador con `tickets:assign` (`false`).
    - **`allowFcr`:** si se permite resolución en primer contacto directamente desde `OPEN`.
    - **`defaultChecklist`:** tareas estándar que se crean automáticamente al abrir el ticket.
- **`TicketRoutingRule`:** reglas configurables por plantilla/categoría/área y por **`Region`** o **`AdministrativeRegion`** (ej. Soporte Técnico Capital vs Soporte Técnico Occidente / Los Andes).

---

## 2. Motor de Enrutamiento Automático (`TicketRoutingEngine`)

1. Al crear un ticket, el motor determina automáticamente el **área** y la **unidad resolutora** evaluando las reglas activas en orden de especificidad (plantilla + región → categoría + región administrativa → valores por defecto de plantilla/categoría/área).
2. **Simulación sin crear tickets:** los líderes de catálogo pueden probar cómo enrutará una combinación usando `POST /api/v1/ticket-catalog/routing-rules/preview`.
3. **Restricción de misma unidad:** por defecto un usuario no debe registrar tickets dirigidos a su propia unidad resolutora, salvo que cuente con el permiso `tickets:create-for-own-unit` y el tipo de caso lo permita.
4. **Corrección de enrutamiento erróneo:**
    - **`POST /api/v1/tickets/:id/redirect`:** redirección _in-place_ hacia otra área/unidad (ideal para errores leves sin molestar al usuario).
    - **`POST /api/v1/tickets/:id/cancel-and-clone`:** anula el ticket original y crea uno nuevo con la plantilla/área correcta cuando fue muy mal clasificado.

---

## 3. Ciclo de Vida y Máquina de Estados

```mermaid
stateDiagram-v2
    [*] --> PENDING_APPROVAL : "requiresApproval = true"
    [*] --> OPEN : "requiresApproval = false"

    PENDING_APPROVAL --> OPEN : "Aprobado (/approve)"
    PENDING_APPROVAL --> CANCELLED : "Rechazado (/reject)"

    OPEN --> IN_PROGRESS : "Tomar (/claim) o Asignar (/assign)"
    OPEN --> RESOLVED : "FCR si allowFcr = true (/resolve)"
    OPEN --> CANCELLED : "Cancelar (/cancel o /cancel-and-clone)"

    IN_PROGRESS --> WAITING_USER : "Pausar SLA (/pause)"
    WAITING_USER --> IN_PROGRESS : "Reanudar SLA (/resume)"
    IN_PROGRESS --> RESOLVED : "Resolver (/resolve)"
    IN_PROGRESS --> CANCELLED : "Cancelar (/cancel)"

    RESOLVED --> CLOSED : "Cierre manual (/close) o Autocierre (+3 dias habiles)"
    RESOLVED --> IN_PROGRESS : "Reabrir (/reopen)"

    CLOSED --> [*]
    CANCELLED --> [*]
```

- **Aprobaciones (`ticket_approvals`):** cuando una plantilla exige autorización, el ticket queda en `PENDING_APPROVAL` hasta que un usuario con `tickets:approve` ejecute `/approve` o `/reject`.
- **Pausa de SLA:** al pasar a `WAITING_USER`, el reloj hábil de SLA se pausa y al reanudar (`/resume`) se recalcula la fecha objetivo respetando el tiempo restante.
- **Encuesta CSAT:** disponible tras `RESOLVED`/`CLOSED` con expiración de **`+5 días hábiles`** (`POST /api/v1/tickets/:id/csat`).
- **Autocierre:** un ticket en `RESOLVED` sin reapertura se cierra automáticamente **`+3 días hábiles`** después.
- **Concurrencia optimista:** las mutaciones validan `version` y devuelven `409 Conflict` si otro operador actualizó el caso simultáneamente.

---

## 4. Cálculo de SLA Hábil (`BusinessHoursSlaCalculator`) y Jobs

- El SLA se calcula exclusivamente sobre **horario laboral** (`America/Caracas`, excluyendo fines de semana y horas no laborables).
- Estado de salud del SLA: **`ON_TRACK` → `AT_RISK` → `BREACHED`**.
- **`TicketSlaAndAutoCloseJob`** (ejecución periódica en segundo plano cada `TICKET_SLA_JOB_INTERVAL_MS`, por defecto `300s` cuando `TICKET_SLA_JOB_ENABLED=true`):
    - Recalcula estados de SLA y dispara alertas best-effort por correo (vía `DisabledAwareNotificationMailer`, inactivo si `MAIL_NOTIFICATIONS_ENABLED=false`).
    - Autocierra tickets `RESOLVED` vencidos.
- **Ejecución manual:** `POST /api/v1/tickets/jobs/run-sla-check` (protegido con `tickets:run-jobs`, asignado solo a `Administrador del Sistema`).

---

## 5. Experiencia Portal vs Consola TI

- **Notas internas (`ticket_comments`):** los comentarios marcados como internos solo se muestran al personal con `tickets:comment-internal` / consola TI; el usuario de portal **nunca** ve notas internas.
- **Contexto seguro para formularios de creación:**
    - `GET /api/v1/tickets/context/my-assets`: equipos asignados al usuario autenticado.
    - `GET /api/v1/tickets/context/lookup-devices`: búsqueda controlada de equipo afectado (útil cuando el caso se abre para un tercero).
    - `GET /api/v1/tickets/context/lookup-employees` y `/lookup-locations`.
- **Adjuntos seguros (`ticket_attachments`):** almacenados en `UPLOAD_DIR/tickets/`, máximo **10 MB**, validación real por _magic bytes_ (`JPG`, `PNG`, `WebP`, `PDF`) y protección contra _path traversal_.
- **Base de Conocimiento integrada:**
    - `GET /api/v1/tickets/suggestions` y `GET /api/v1/tickets/:id/suggestions` (`TicketKnowledgeSuggestionsFinder`) sugieren `Manual` y `KnownError` relevantes mientras se crea o atiende un caso.
    - Vinculación de tickets con `known_error_id` para contabilizar ocurrencias de errores conocidos.
- **Trazabilidad:** cada transición, asignación, redirección, comentario y adjunto queda registrado en `ticket_activities` y publica eventos de dominio en RabbitMQ.

---

## 6. Perfiles Operativos en Mesa de Ayuda

| Perfil                        | Rol operativo                                                                                             | Restricciones clave                                                                                     |
| :---------------------------- | :-------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------ |
| **Solicitante (Portal)**      | Consulta catálogo portal, abre tickets propios, adjunta archivos, responde y califica CSAT.               | No ve notas internas ni tickets de otros usuarios.                                                      |
| **Creador Corporativo**       | Abre casos en nombre de terceros (`tickets:create-on-behalf`, ej. Gestión de Accesos / Seguridad).        | No puede resolver ni cerrar casos de Soporte.                                                           |
| **CAI Soporte (Helpdesk N1)** | Visibilidad transversal (`manage-cross-unit`), triage, notas internas, edición informativa y redirección. | No puede tomar, resolver, cerrar, cancelar ni cambiar `priority`.                                       |
| **Especialista Resolutor**    | Ve la bandeja completa de su unidad, atiende, pausa/reanuda SLA, actualiza checklist y resuelve.          | Requiere grupo opcional `Auto-asignación de Tickets` (`tickets:claim`) y `allowSelfClaim` de plantilla. |
| **Coordinador / Gerente**     | Asigna técnicos (`tickets:assign`), aprueba, cierra/cancela y consulta dashboard SLA.                     | Acotado a su jerarquía (salvo `manage-cross-unit`).                                                     |
| **Aprobador de Área**         | Aprueba o rechaza tickets en `PENDING_APPROVAL` (`tickets:approve`).                                      | No administra catálogo ni resuelve casos.                                                               |
| **Líder de Catálogo**         | Gestiona áreas, categorías, plantillas, SLAs y reglas de enrutamiento (`ticket-catalog:manage`).          | No dispara jobs administrativos (`tickets:run-jobs`).                                                   |

---

## 7. Dashboard de Métricas (`GET /api/v1/tickets/dashboard`)

Requiere permiso `tickets:read-dashboard` y entrega:

- Totales generales y conteos por estado, prioridad, área y unidad resolutora.
- Porcentaje de cumplimiento de SLA, promedio de CSAT, tasa de FCR y tiempo promedio de resolución.
- Top de plantillas más demandadas en el período consultado.

_(Para el detalle de los grupos de permisos exactos por departamento y cargo, consulta [permissions-guide.md](permissions-guide.md).)_

# Guía del Sistema de Permisos (RBAC + ABAC)

Este documento explica cómo funciona el motor de autorización del backend, cómo se combinan las políticas de acceso por **rol, unidad y cargo**, cómo restringir categorías de inventario con `allowedCategoryIds` y la matriz recomendada para cada área de la empresa.

---

## 1. Modelo de Autorización (3 Niveles)

```mermaid
flowchart LR
    Perm["Permission (ej. devices:read-list)"]
    Group["PermissionGroup (ej. Lector de Inventario)"]
    Policy["AccessPolicy (roleId, unidadId, cargoId, priority, allowedCategoryIds)"]
    Resolver["AccessPolicyResolver + UserAuthorizationService"]
    Cache[("Redis authz:*")]

    Perm --> Group
    Group --> Policy
    Policy --> Resolver
    Resolver <--> Cache
```

- **`Permission`:** permiso atómico de acción sobre un recurso (ej. `tickets:claim`, `tickets:assign`, `devices:edit-immutable-fields`).
- **`PermissionGroup`:** agrupación modular reutilizable por función (ej. `Lector de Inventario`, `Helpdesk Nivel 1`, `Coordinador de Tickets`).
- **`AccessPolicy`:** vincula uno o varios `PermissionGroup` a una combinación de:
    - `roleId` (opcional)
    - `unidadId` (opcional)
    - `cargoId` (opcional)
    - `priority` (orden referencial)
    - **`allowedCategoryIds`** (opcional, ABAC): arreglo JSON de IDs de categoría (ej. `['26', '27']`) o `null` (sin restricción de categoría).

---

## 2. Separación `Employee` vs `User` (`userType`)

| `userType` | Uso típico                        | Login Local | Login LDAP / AD | Acceso típico                                    |
| :--------- | :-------------------------------- | :---------- | :-------------- | :----------------------------------------------- |
| `PORTAL`   | Empleados comunes / solo portal   | Bloqueado   | Permitido (JIT) | Solo `Portal de Tickets` (`roleId = 8`).         |
| `STAFF`    | Personal operativo de la app / TI | Permitido   | Permitido       | Inventario, Tickets, Software, etc. según áreas. |
| `SYSTEM`   | Cuentas técnicas / automatización | Permitido   | Bloqueado       | Administración / mantenimiento interno.          |

- **Consejo operativo:** si un equipo (por ejemplo **CAI Soporte**) no debe entrar al módulo de inventario, déjalos sin grupos de `devices`/`employees`/`locations` (o usa `userType = PORTAL` si solo requieren vista de portal).

---

## 3. Reglas Exactas de Evaluación (`AccessPolicyResolver`)

1. **Bypass de Administrador (`roleId = 1`):** los administradores omiten la evaluación de `AccessPolicy` (`isAdmin: true`, acceso total, `allowedCategoryIds: null`).
2. **Coincidencia y acumulación por capas:** todas las políticas que coinciden con `(roleId, unidadId, cargoId)` del usuario **se suman** (unión de sus `permissionGroupIds`). Por eso conviene estructurar en 3 capas sin repetir grupos:
    - **Capa 0 — Portal base:** `roleId = 8` → `Portal de Tickets`.
    - **Capa 1 — Base por Unidad:** `unidadId = X, cargoId = null` → permisos diarios de esa gerencia.
    - **Capa 2 — Plus por Cargo:** `unidadId = X, cargoId = Coordinador / Gerente / VP` → **solo** los grupos adicionales de supervisión, asignación o aprobación.
3. **Regla exacta de `allowedCategoryIds` (ABAC):**
    - Si **ninguna** política coincidente define `allowedCategoryIds` (todas tienen `null`), el usuario ve **todas** las categorías (`null`).
    - Si **al menos una** política coincidente define un arreglo (ej. Energía con `['26', '27']`), el alcance efectivo es la **unión de todos los arreglos no nulos**.
    - Una política global con `allowedCategoryIds: null` (como `Portal de Tickets`) **no** anula la restricción de categoría de la política de su unidad.
4. **Regla de seguridad crítica:** nunca crees políticas comodín con `roleId = null`, `cargoId = null` y `unidadId = null` simultáneamente, porque coincidirían con **todos** los usuarios del sistema.
5. **Caché e invalidación:** los permisos efectivos se cachean en Redis (`authz:*`). El bus de eventos invalida la caché automáticamente cuando cambia una `AccessPolicy`, `PermissionGroup` o `Permission`. Si alguna vez editas datos directo en SQL, limpia manualmente con `POST /api/v1/admin/cache/clear` enviando `{ "patterns": ["authz:*"] }`.

---

## 4. Matriz Recomendada por Área y Cargo

Los nombres de grupos coinciden con los seeders (`20251116095823` hasta `20261231000100`).

| Área / Unidad                   | Cargo / Nivel                  | `allowedCategoryIds`        | Grupos de Permisos recomendados                                                                                                                                                                                    |
| :------------------------------ | :----------------------------- | :-------------------------- | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Todos (Capa 0)**              | `role = Portal (8)`            | `null`                      | `Portal de Tickets`                                                                                                                                                                                                |
| **CAI Soporte (Helpdesk N1)**   | Analista _(base unidad)_       | `null`                      | `Helpdesk Nivel 1` + `Portal de Tickets` _(triage/seguimiento transversal, sin resolver, cerrar ni cancelar)_                                                                                                      |
| **CAI Soporte**                 | Coordinador _(plus cargo)_     | `null`                      | `Coordinador de Tickets` + `Líder de Catálogo de Tickets` _(opcional)_                                                                                                                                             |
| **CAI Soporte**                 | Gerente Depto. _(plus cargo)_  | `null`                      | `Coordinador de Tickets` + `Líder de Catálogo de Tickets` + `Aprobador de Tickets`                                                                                                                                 |
| **Seguridad de Datos**          | Operador Antivirus _(base)_    | `null`                      | `Seguridad de Datos - Operador Antivirus` + `Agente de Tickets` _(si atienden tickets propios)_                                                                                                                    |
| **Seguridad de Datos**          | Coordinador / Gerente _(plus)_ | `null`                      | `Seguridad de Datos - Auditor / Supervisor` + `Coordinador de Tickets` + `Aprobador de Tickets` + `To-Do Coordinación`                                                                                             |
| **Gestión de Accesos**          | Analista _(base unidad)_       | `null`                      | `Portal de Tickets` + `Creador Corporativo de Tickets` + `Lector de Empleados` _(opc.)_ + `Lector de Inventario` _(opc.)_                                                                                          |
| **Gestión de Accesos**          | Coordinador / Gerente _(plus)_ | `null`                      | `Aprobador de Tickets` + `Coordinador de Tickets` _(opc.)_ + `Gestor de Usuarios` _(solo si gestionan cuentas)_                                                                                                    |
| **Soporte Técnico (Cap./Occ.)** | Especialista _(base unidad)_   | `null`                      | `Lector/Gestor de Inventario` + `Lector de Empleados` + `Lector de Ubicaciones` + `Lector/Operador de Software` + `Lector/Colaborador de Base de Conocimiento` + `To-Do Operativo` + `Agente de Tickets`           |
| **Soporte Técnico**             | Coordinador _(plus cargo)_     | `null`                      | `Coordinador de Tickets` + `Aprobador de Tickets` + `To-Do Coordinación` + `Gestor de Empleados` + `Gestor de Ubicaciones` + `Monitor Operacional` + `Analista de Métrica` + `Gestor de Base de Conocimiento y SO` |
| **Soporte Técnico**             | Gerente _(plus cargo)_         | `null`                      | Todo lo de Coordinador + `Editor de Campos Críticos` + `Gestor de Software y Licencias` + `Gestor de Usuarios` + `Lector/Gestor de Reglas de Migración`                                                            |
| **VP Tecnología / Soporte**     | Vicepresidente _(plus cargo)_  | `null`                      | `Monitor Operacional` + `Analista de Métrica` + `Coordinador de Tickets` + `Aprobador de Tickets` + `To-Do Transversal` + `Auditoría / Contraloría (Solo Lectura)`                                                 |
| **Gerencia Área Energía**       | Técnico / Especialista         | `['26', '27']` _(TV y UPS)_ | `Lector de Inventario` _(o + `Gestor de Inventario`)_ + `Lector de Ubicaciones` + `Agente de Tickets` + `Portal de Tickets`                                                                                        |
| **Gerencia Área Energía**       | Coordinador / Gerente _(plus)_ | Hereda `['26', '27']`       | `Coordinador de Tickets` + `Aprobador de Tickets` + `To-Do Coordinación` _(opc.)_                                                                                                                                  |
| **Redes y Telecomunicaciones**  | Especialista _(base unidad)_   | `['28', '29', '30', '31']`  | `Redes y Telecomunicaciones - Operador` + `Agente de Tickets` + `Portal de Tickets` _(Switches, Routers, Access Points, Teléfonos VoIP)_                                                                           |
| **Redes y Telecomunicaciones**  | Coordinador / Gerente _(plus)_ | Hereda `['28'..'31']`       | `Coordinador de Tickets` + `Aprobador de Tickets` + `To-Do Coordinación`                                                                                                                                           |
| **Recursos Humanos (RRHH)**     | Analista / Coord. / Gerente    | `null`                      | Base: `RRHH - Analista de Personal`. Plus cargo: `RRHH - Coordinador / Gerente`.                                                                                                                                   |
| **Logística / Despacho**        | Operador                       | `null`                      | `Gestor de Envíos y Logística`.                                                                                                                                                                                    |
| **Servicios Generales / Mant.** | Técnico / Coord. / Gerente     | `null`                      | Base: `Agente de Tickets` + `Portal de Tickets`. Plus cargo: `Coordinador de Tickets` + `Aprobador de Tickets`.                                                                                                    |
| **Auditoría / Contraloría**     | Auditor                        | `null`                      | `Auditoría / Contraloría (Solo Lectura)`.                                                                                                                                                                          |
| **TI Core / Super Admin**       | Administrador                  | `null`                      | `Administrador del Sistema` + `Administración de Accesos` + `Administrador de Configuración` (incluye `admin:clear-cache` y `tickets:run-jobs`).                                                                   |

---

## 5. Control de Bandeja Completa vs Auto-asignación de Tickets

Tu plataforma permite que los técnicos **vean toda la bandeja de su unidad sin poder tomar tickets por su cuenta** mediante dos controles complementarios:

1. **Permiso `tickets:claim`:**
    - `tickets:read-list` + `tickets:read` habilitan ver la bandeja completa de la unidad.
    - `tickets:claim` es el permiso específico que permite tomar un ticket abierto.
    - Con el seeder `20270102000200-split_ticket_claim_permission_group.js`, `Agente de Tickets` queda **sin** `tickets:claim` (los técnicos solo atienden lo que asigna un coordinador con `tickets:assign`) y se crea el grupo opcional **`Auto-asignación de Tickets`** (solo `tickets:claim`) para asignarlo únicamente a las áreas o cargos autorizados.
2. **Bandera `allowSelfClaim` en la plantilla (`TicketTemplate`):**
    - Si una plantilla tiene `allowSelfClaim = false` (por ejemplo incidentes críticos o traslados de equipos), ningún usuario puede tomar el caso por sí mismo aunque tenga `tickets:claim`: el sistema exige que un usuario con `tickets:assign` lo asigne.

---

## 6. Procedimiento para Crear o Auditar una Política desde la UI

1. Identifica el `roleId`, `unidadId` y (si es capa de supervisión) el `cargoId`.
2. Crea la política en **Control de Acceso → Políticas de Acceso** (nunca dejes los tres campos vacíos).
3. Si el área solo debe ver ciertas categorías (ej. Energía `['26', '27']` o Redes `['28', '29', '30', '31']`), configúralas en `allowedCategoryIds`.
4. Asigna únicamente los grupos de permisos necesarios (sin duplicar los de la política base de su unidad).
5. Valida el resultado iniciando sesión con un usuario de prueba y consultando `GET /api/v1/auth/me/permissions`, verificando tanto `permissions` como `allowedCategoryIds`.

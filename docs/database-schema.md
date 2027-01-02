# Modelo de Datos y Relaciones entre Tablas

Este documento presenta el esquema relacional de **PostgreSQL** gestionado por Sequelize (70+ tablas y modelos definidos en `src/Contexts/**/infrastructure/**/*Schema.ts`). Los diagramas se agrupan por dominio para mantener legibilidad.

---

## 1. Convenciones de Esquema

- **Nomenclatura:** nombres de tablas y columnas en `snake_case` (`underscored: true`).
- **Identificadores:**
    - Entidades transaccionales y maestros dinámicos (`devices`, `employees`, `locations`, `models`, `tickets`, `tasks`, `softwares`, etc.): **UUIDv4**.
    - Catálogos estáticos (`main_categories`, `categories`, `status`, `role`, `regions`, `states`, `cities`, `location_status`, `type_of_sites`, `administrative_regions`, `operating_systems`, etc.): **IDs string/enteros secuenciales** sembrados por los seeders base.
- **Concurrencia Optimista:** columna `version INTEGER` incrementada atómicamente en cada `UPDATE`.
- **Migraciones y Seeders:**
    - Esquema gestionado por `sequelize-cli` (registro en `SequelizeMeta`).
    - Datos base gestionados por los `53` seeders conservados (catálogos, permisos, configuración y módulos modernos; registro en `sequelize_data`).
    - Para demos/portafolio sin datos reales existe `scripts/demo/seed-demo-data.js` (`pnpm run seed:demo`).

---

## 2. Identidad, Organización y Control de Acceso (RBAC/ABAC)

```mermaid
erDiagram
    unidades ||--o{ unidades : "parent_id (jerarquia)"
    unidades ||--o{ employees : "unidad_id"
    cargos ||--o{ employees : "cargo_id"
    cargos }o--o{ unidades : "cargo_unidad"

    employees ||--o| users : "employee_id"
    role ||--o{ users : "role_id"

    role ||--o{ access_policies : "role_id"
    cargos ||--o{ access_policies : "cargo_id"
    unidades ||--o{ access_policies : "unidad_id"

    access_policies }o--o{ permission_groups : "access_policy_group"
    permission_groups }o--o{ permissions : "asignacion_permiso_grupo"

    users {
        uuid id PK
        uuid employee_id FK
        int role_id FK
        string user_type "STAFF | PORTAL | SYSTEM"
        string status
        string email
    }
    employees {
        uuid id PK
        int employee_code
        uuid unidad_id FK
        uuid cargo_id FK
        string type "regular | contractor | apprentice | generic"
        int version
    }
    access_policies {
        uuid id PK
        int role_id FK
        uuid cargo_id FK
        uuid unidad_id FK
        int priority
        jsonb allowed_category_ids
        int version
    }
```

---

## 3. Ubicaciones, Sedes y Monitoreo de Red

```mermaid
erDiagram
    administrative_regions ||--o{ regions : "administrative_region_id"
    regions ||--o{ states : "region_id"
    states ||--o{ cities : "state_id"
    cities ||--o{ sites : "city_id"

    sites ||--o{ locations : "site_id"
    type_of_sites ||--o{ locations : "type_of_site_id"
    location_status ||--o{ locations : "location_status_id"

    locations }o--o{ isp_links : "location_isp_link"
    locations ||--o| location_monitorings : "location_id"
    location_monitorings ||--o{ location_monitoring_uptimes : "location_monitoring_id"

    sites {
        uuid id PK
        string name
        string address
        decimal latitude "NULL [-90, 90]"
        decimal longitude "NULL [-180, 180]"
        string city_id FK
    }
    locations {
        uuid id PK
        string name
        string subnet
        string site_id FK
        string type_of_site_id FK
        string location_status_id FK
        int version
    }
```

---

## 4. Catálogos, Modelos y Dispositivos (Inventario)

```mermaid
erDiagram
    main_categories ||--o{ categories : "main_category_id"
    categories }o--o{ brands : "category_brand"

    categories ||--o{ models : "category_id"
    brands ||--o{ models : "brand_id"
    models ||--o| model_computers : "model_series_id"
    models ||--o| model_laptops : "model_series_id"
    models ||--o| model_monitors : "model_series_id (Monitor y TV)"
    models ||--o| model_printers : "model_series_id"
    models ||--o| model_keyboards : "model_series_id"
    models ||--o| model_mouses : "model_series_id"

    models }o--o{ processors : "model_processor"
    memory_ram_types ||--o{ model_computers : "memory_ram_type_id"
    memory_ram_types ||--o{ model_laptops : "memory_ram_type_id"
    input_types ||--o{ model_keyboards : "input_type_id"
    input_types ||--o{ model_mouses : "input_type_id"

    devices }o--o| devices : "parent_device_id (perifericos)"
    status ||--o{ devices : "status_id"
    categories ||--o{ devices : "category_id"
    brands ||--o{ devices : "brand_id"
    models ||--o{ devices : "model_id"
    employees ||--o{ devices : "employee_id"
    locations ||--o{ devices : "location_id"

    devices ||--o| device_computers : "device_id"
    devices ||--o| device_hard_drives : "device_id"
    devices ||--o| device_printers : "device_id"
    devices ||--o| device_monitorings : "device_id"
    device_monitorings ||--o{ device_monitoring_uptimes : "device_monitoring_id"

    operating_systems ||--o{ operating_system_versions : "family_id"
    operating_system_versions ||--o{ device_computers : "operating_system_id"
    operating_system_arqs ||--o{ device_computers : "operating_system_arq_id"
    hard_drive_capacities ||--o{ device_computers : "hard_drive_capacity_id"
    hard_drive_types ||--o{ device_computers : "hard_drive_type_id"

    migration_rules }o--o{ processors : "processors_migration_rules"
    migration_rules }o--o{ operating_systems : "operating_systems_migration_rules"
```

- **Nota de categorías nuevas:** `MainCategory '6'` (`Energía y Respaldo`) agrupa `UPS` (`category_id = '27'`, genérico sin sub-tabla dedicada). `Televisores` (`category_id = '26'`) pertenece a `MainCategory '2'` (`Pantallas y Displays`) y comparte `model_monitors` (`screen_size` de `11` a `120` pulgadas). `MainCategory '7'` (`Redes y Telecomunicaciones`) agrupa `Switches` (`'28'`), `Routers` (`'29'`), `Access Points` (`'30'`) y `Teléfonos VoIP` (`'31'`), también genéricas sin sub-tabla dedicada.
- **Tabla auxiliar de importación:** `import_aliases` memoriza decisiones de homologación entre textos crudos de Excel y UUIDs de catálogos reales (`location`, `processor`, `os`, `brand`, `model`, etc.).

---

## 5. Software, Cumplimiento y Base de Conocimiento

```mermaid
erDiagram
    softwares ||--o{ software_licenses : "software_id"
    softwares ||--o{ software_assignments : "software_id"
    software_licenses ||--o{ software_assignments : "license_id"
    devices ||--o{ software_assignments : "device_id (nullable)"
    employees ||--o{ software_assignments : "employee_id (nullable)"

    software_profiles ||--o{ software_profile_items : "profile_id"
    softwares ||--o{ software_profile_items : "software_id"
    software_profiles }o--o{ cargos : "software_profile_cargos"
    software_profiles }o--o{ categories : "software_profile_categories"

    softwares }o--o{ operating_systems : "software_os_compatibility"
    manuals }o--o{ softwares : "manual_software"
    manuals }o--o{ categories : "manual_categories"
    manuals }o--o{ models : "manual_models"
    manuals }o--o{ operating_systems : "manual_os_families"

    known_errors }o--o{ softwares : "known_error_software"
    known_errors }o--o{ categories : "known_error_categories"
    known_errors }o--o{ models : "known_error_models"
    known_errors }o--o{ operating_systems : "known_error_os_families"
```

- **Restricción clave (`software_assignments`):** `CHECK (device_id IS NOT NULL OR employee_id IS NOT NULL)` — toda asignación pertenece a un equipo, a un empleado o a ambos.

---

## 6. Mesa de Ayuda (Tickets), To-Do, Envíos y Auditoría

```mermaid
erDiagram
    ticket_areas ||--o{ ticket_categories : "area_id"
    ticket_categories ||--o{ ticket_templates : "category_id"
    ticket_templates ||--o{ ticket_routing_rules : "template_id"

    ticket_templates ||--o{ tickets : "template_id"
    ticket_areas ||--o{ tickets : "area_id"
    ticket_categories ||--o{ tickets : "category_id"
    devices ||--o{ tickets : "device_id"
    employees ||--o{ tickets : "requester_employee_id"
    known_errors ||--o{ tickets : "known_error_id"

    tickets ||--o{ ticket_approvals : "ticket_id"
    tickets ||--o{ ticket_comments : "ticket_id"
    tickets ||--o{ ticket_attachments : "ticket_id"
    tickets ||--o{ ticket_checklist_items : "ticket_id"
    tickets ||--o{ ticket_activities : "ticket_id"

    todo_batches ||--o{ tasks : "batch_id"
    tasks ||--o{ todo_checklist_items : "todo_id"
    tasks ||--o{ todo_comments : "todo_id"

    shipments ||--o{ shipment_devices : "shipment_id"
    devices ||--o{ shipment_devices : "device_id"

    users ||--o{ histories : "user_id"
    devices ||--o{ histories : "device_id"
```

---

## 7. Tablas Transversales y Relaciones Polimórficas

| Tabla              | Propósito                                                                                        |
| :----------------- | :----------------------------------------------------------------------------------------------- |
| `histories`        | Auditoría polimórfica (`entity_type`, `entity_id`, `action`, `old_data`, `new_data`, `user_id`). |
| `settings`         | Parámetros dinámicos clave/valor (con bandera `is_protected` para enmascarar valores sensibles). |
| `import_aliases`   | Diccionario de homologación aprendido en importaciones masivas Excel.                            |
| `shipment_devices` | Snapshot inmutable del equipo enviado (`categoryName`, serial, etc.) al momento del despacho.    |
| `todo_batches`     | Agrupa tareas masivas generadas por selección de dispositivos o archivo Excel (máx. 300).        |
| `SequelizeMeta`    | Control de migraciones aplicadas (gestionado por `sequelize-cli`).                               |
| `sequelize_data`   | Control de seeders aplicados (gestionado por `sequelize-cli`).                                   |

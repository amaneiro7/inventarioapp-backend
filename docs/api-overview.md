# Mapa de API REST y Contratos Transversales

Este documento resume las convenciones HTTP comunes y el catálogo de rutas expuestas por el backend bajo el prefijo **`/api/v1`** (más `/health` en la raíz). Para consultar el detalle de parámetros y esquemas por endpoint, utiliza Swagger UI en desarrollo (`/api/v1/api-docs` cuando `ENABLE_SWAGGER=true`).

---

## 1. Esquemas de Autenticación

| Tipo de Cliente                | Mecanismo                                                                                | Endpoints                      |
| :----------------------------- | :--------------------------------------------------------------------------------------- | :----------------------------- |
| **Usuarios (Frontend/Portal)** | `Authorization: Bearer <accessToken>` + cookie HttpOnly `refreshToken` (rotación `POST`) | Mayoría de `/api/v1/*`         |
| **Servicios / Agente M2M**     | Cabecera interna validada con `timingSafeEqual` (`INTERNAL_SHARED_SECRET`)               | `/api/v1/internal/*`           |
| **Firma Pública (Intranet)**   | `publicClientMiddleware` (red privada RFC1918 / subnets + token + rate limit)            | `/api/v1/public/employees/...` |

- **Renovación de sesión:** `POST /api/v1/auth/refresh-token` (rota el `refreshToken` y emite un nuevo `accessToken`).
- **Rate limiting dedicado:** `loginLimiter` (5/15m), `changeExpiredPasswordLimiter` (10/15m), `refreshTokenLimiter` (30/15m) y `publicSignatureLimiter` (20/15m).

---

## 2. Estándar de Consultas (`Criteria`), Paginación y Ordenamiento

Los endpoints de listado (`GET`) usan `CriteriaFromUrlConverter` (requiere `query parser: 'extended'` de Express 5):

```text
GET /api/v1/devices?filters[0][field]=statusId&filters[0][operator]==&filters[0][value]=1&orderBy=updatedAt&orderType=DESC&page=1&pageSize=25
```

- `filters[i][field]`: campo permitido (allowlist por repositorio).
- `filters[i][operator]`: `=`, `!=`, `CONTAINS`, `NOT_CONTAINS`, `GT`, `GTE`, `LT`, `LTE`, `IN`, etc.
- `orderBy` / `orderType`: `ASC` | `DESC` (insensible a mayúsculas).
- `page` / `pageSize`: paginación estándar con respuesta `{ data, info: { total, page, totalPage } }`.

---

## 3. Concurrencia Optimista y Códigos HTTP Estándar

- **Concurrencia optimista (`version`):** las mutaciones (`PATCH` / acciones de estado) sobre entidades versionadas requieren enviar `version` cuando `REQUIRE_OPTIMISTIC_VERSION=true`. Si otra operación modificó el registro entretanto, la API responde **`409 Conflict`**.

| Código | Significado                                                               |
| :----- | :------------------------------------------------------------------------ |
| `200`  | Operación exitosa (lectura o actualización).                              |
| `201`  | Recurso creado exitosamente.                                              |
| `204`  | Operación completada sin cuerpo de respuesta.                             |
| `400`  | Error de validación de formato o regla de negocio (`InvalidArgument`).    |
| `401`  | Token ausente, inválido, expirado o revocado en `TokenDenylist`.          |
| `403`  | Sin permiso RBAC/ABAC o acceso denegado por origen (`public`/`internal`). |
| `404`  | Recurso no encontrado.                                                    |
| `409`  | Conflicto de concurrencia optimista (`version`) o unicidad.               |
| `422`  | Entidad no procesable por validación de parámetros/esquema.               |
| `429`  | Límite de peticiones excedido (rate limit).                               |
| `500`  | Error interno inesperado (registrado por Winston sin exponer stack).      |

---

## 4. Catálogo de Rutas por Módulo (`/api/v1`)

| Módulo / Contexto  | Prefijo(s) Principal(es)                                                                                        | Capacidades Destacadas                                                                                        |
| :----------------- | :-------------------------------------------------------------------------------------------------------------- | :------------------------------------------------------------------------------------------------------------ |
| **Salud**          | `GET /health`                                                                                                   | Estado de PostgreSQL, Redis, RabbitMQ y MongoDB (`HealthCheckService`).                                       |
| **Auth**           | `/auth/login/local`, `/auth/login/ldap`, `/auth/refresh-token`, `/auth/logout`, `/auth/me/permissions`          | Login local/LDAP, rotación token, revocación y permisos efectivos + `allowedCats`.                            |
| **Users & Roles**  | `/users/*`, `/roles/`                                                                                           | Registro, cambio/reset de clave, desbloqueo, desactivar/reactivar y actualización.                            |
| **Access Control** | `/access-policies`, `/permissiongroups/`, `/permissions/`                                                       | Políticas RBAC/ABAC, grupos y catálogo de permisos.                                                           |
| **Admin / Cache**  | `/admin/cache/clear`, `/settings/*`                                                                             | Limpieza de caché por claves/patrones, `settings` dinámicos y `monitoring-status`.                            |
| **Organización**   | `/unidades/`, `/cargos/`, `/employees/`, `/public/employees/signature/:identifier`                              | Jerarquía organizacional, descarga Excel y firma pública endurecida.                                          |
| **Ubicaciones**    | `/administrativeregions/`, `/regions/`, `/states/`, `/cities/`, `/sites/`, `/locations/*`, `/isp-links/`        | Coordenadas en `Site`, orden geográfico completo, monitoreo e historial de uptime.                            |
| **Catálogos TI**   | `/maincategories/`, `/categories/`, `/brands/`, `/models/*`, `/status/`, `/inputtypes/`, `/memoryramtypes/`     | Catálogos base incluyendo `Televisores` (`26`), `UPS` (`27`), `POWER` (`6`) y `NETWORK` (`7`: `'28'`–`'31'`). |
| **Hardware & OS**  | `/processors/`, `/harddrivecapacities/`, `/harddrivetypes/`, `/operatingsystemfamilies/`, `/operatingsystems/*` | Procesadores, discos, familias/versiones/arquitecturas de SO y `migration-rules`.                             |
| **Inventario**     | `/devices/*`, `/dashboard/`                                                                                     | CRUD, periféricos, exportación Excel, dashboards, monitoreo ICMP e historial uptime.                          |
| **Importación**    | `/imports/devices/preview`, `/imports/devices/apply`, `/imports/aliases`                                        | Dry-run asistido desde Excel, aplicación masiva y memoria de alias.                                           |
| **Software**       | `/software/*`, `/software-licenses/*`, `/software-assignments/*`, `/software-profiles/*`                        | Cupos transaccionales, `pending-devices` (antivirus), cumplimiento y perfiles.                                |
| **Knowledge Base** | `/manuals/*`, `/known-errors/*`, `/knowledge-base/dashboard`                                                    | Manuales Markdown + PDF (`nosniff`), errores conocidos y dashboard.                                           |
| **Tickets ESM**    | `/ticket-catalog/*`, `/tickets/*`                                                                               | Portal/admin catálogo, simulación de enrutamiento, ciclo completo, CSAT y dashboard.                          |
| **To-Do / Tareas** | `/todos/*`, `/todos/batches`, `/todos/bulk`                                                                     | Tareas cifradas, colas de equipo, checklist, comentarios y carga masiva (máx. 300).                           |
| **Envíos**         | `/shipments/*`                                                                                                  | Envíos con correlativo anual, snapshots de dispositivos y dashboard.                                          |
| **Auditoría**      | `/histories/`, `/histories/dashboard/`                                                                          | Bitácora enriquecida y métricas filtradas por `allowedCategoryIds`.                                           |
| **M2M Interno**    | `/internal/users/:id/validate`, `/internal/devices/:id`, `/internal/employees/:id`, `/internal/inventory/sync`  | Integración entre servicios y sincronización del agente PowerShell de inventario.                             |

# Documentación Técnica — Inventario & Mesa de Ayuda (Backend)

Bienvenido al índice maestro de documentación técnica del backend. Este directorio sigue el enfoque **Docs-as-Code**: la documentación vive versionada junto al código en Markdown + diagramas **Mermaid**, de modo que cualquier cambio funcional o estructural pueda actualizarse dentro del mismo Pull Request.

---

## Mapa de Navegación por Audiencia

| Audiencia                           | Documento                                              | Contenido Principal                                                                         |
| :---------------------------------- | :----------------------------------------------------- | :------------------------------------------------------------------------------------------ |
| **Arquitectura y Desarrollo**       | [architecture.md](architecture.md)                     | Contenedores, capas DDD/Hexagonal, 18 Bounded Contexts, Awilix DI, RabbitMQ, Redis y Auth.  |
| **Base de Datos y DBA**             | [database-schema.md](database-schema.md)               | 5 diagramas ER (Mermaid) agrupados por dominio, tablas puente N:M, índices y convenciones.  |
| **Producto y Lógica de Negocio**    | [business-logic.md](business-logic.md)                 | Reglas de dominio: RBAC/ABAC, inventario, periféricos, antivirus, tickets ESM, To-Do y más. |
| **Integración Frontend / Clientes** | [api-overview.md](api-overview.md)                     | Autenticación, formato `Criteria`, concurrencia `409`, códigos HTTP y mapa `/api/v1/*`.     |
| **Flujos de Usuario (Mermaid)**     | [user-flows.md](user-flows.md)                         | Diagramas de flujo y secuencia de procesos clave (ej. `CreateUserFromEmployee`).            |
| **Permisos y RBAC/ABAC**            | [permissions-guide.md](permissions-guide.md)           | Modelo 3 niveles, `allowedCategoryIds`, matriz por área/cargo y control de `tickets:claim`. |
| **Gestor de Tickets (ESM)**         | [tickets-guide.md](tickets-guide.md)                   | Catálogo, enrutamiento regional, máquina de estados, SLA hábil, portal vs TI y dashboard.   |
| **Operaciones y Respaldos**         | [backups.md](backups.md)                               | Backups GFS automáticos (PostgreSQL/Mongo/Uploads), restauración y estrategia 3-2-1.        |
| **Cambio de Claves Docker**         | [rotate-infra-passwords.md](rotate-infra-passwords.md) | Comandos `docker exec` manuales para cambiar claves de Postgres, Redis, RabbitMQ y MongoDB. |
| **Agente de Inventario (Windows)**  | [inventory-agent.md](inventory-agent.md)               | Despliegue GPO / Tarea Programada del agente PowerShell hacia `/internal/inventory/sync`.   |
| **Entorno Demo / Portafolio**       | [demo-seed.md](demo-seed.md)                           | Uso del seeder ficticio `pnpm run seed:demo` sin datos reales de la empresa.                |
| **Roadmap y Evolución**             | [roadmap.md](roadmap.md)                               | Entregables completados, pendientes operativos, evolución tipo GLPI y estrategia Monorepo.  |
| **Contexto Rápido del Repo**        | [PROJECT_CONTEXT.md](../PROJECT_CONTEXT.md)            | Resumen ejecutivo para retomar el proyecto rápidamente desde cualquier equipo o sesión.     |

---

## ¿Cómo se mantiene la documentación en entornos empresariales?

En equipos de ingeniería maduros se suele combinar tres prácticas ligeras y sostenibles:

1. **Docs-as-Code (este enfoque):**
    - Documentos Markdown + diagramas Mermaid versionados en Git (`docs/`).
    - Se revisan en los mismos PRs que cambian el código (evitando wikis obsoletas separadas del repositorio).
    - Se formatean automáticamente con Prettier / linters en CI y Husky.
2. **Modelo C4 / arc42 (por niveles de detalle):**
    - _Contexto y Contenedores:_ visión global del sistema ([architecture.md](architecture.md)).
    - _Modelo de Datos y API:_ contratos y esquemas ([database-schema.md](database-schema.md), [api-overview.md](api-overview.md), Swagger UI).
    - _Reglas de Negocio y Flujos:_ invariantes de dominio ([business-logic.md](business-logic.md), [user-flows.md](user-flows.md)).
    - _Runbooks Operativos:_ guías paso a paso para incidencias y operación ([backups.md](backups.md), [inventory-agent.md](inventory-agent.md)).
3. **ADRs (Architecture Decision Records):**
    - Cuando tomes una decisión técnica relevante (ej. adoptar monorepo, cambiar de ORM, agregar SSO OIDC o implementar multi-tenancy), crea un archivo corto en `docs/adr/0001-titulo.md` con: **Contexto → Decisión → Alternativas evaluadas → Consecuencias**.
    - Permite entender en el futuro _por qué_ se eligió una solución sin depender de la memoria del equipo.

> [!TIP]
> Mantén **Swagger / OpenAPI** como fuente viva de esquemas request/response de endpoints individuales, y reserva estos archivos Markdown para explicar relaciones, arquitectura y reglas de negocio que un listado de endpoints por sí solo no muestra.

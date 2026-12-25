# Changelog

Todos los cambios relevantes de este proyecto se documentan aquí.

## [3.3.0-rc.0](https://github.com/amaneiro7/inventarioapp-backend/compare/v2.0.1...v3.3.0-rc.0) (2026-12-25)

### Nuevas funcionalidades

- add create mode in operating system ([6605350](https://github.com/amaneiro7/inventarioapp-backend/commit/66053500499b3d10b0a2e6846a5fa62fce14ec72))
- **api:** agregar validación REQUIRE_OPTIMISTIC_VERSION y respuestas 409/412 en Swagger ([6095747](https://github.com/amaneiro7/inventarioapp-backend/commit/6095747344e21279f3177f70823973212798970f))
- **concurrency:** implementar concurrencia optimista atómica en Software, Licencias, Manuales y Errores ([4769870](https://github.com/amaneiro7/inventarioapp-backend/commit/4769870470773444e0c4c873e8a0b5e853c86a04))
- **device:** incluir jerarquía completa de ubicación en findById y documentar REQUIRE_OPTIMISTIC_VERSION ([987f409](https://github.com/amaneiro7/inventarioapp-backend/commit/987f409f863af773e3d46d5730983ba66f718b7d))
- incorporacion de unas nuevas entidades de manuales y errores y software ([1f1a3d5](https://github.com/amaneiro7/inventarioapp-backend/commit/1f1a3d5327aca88836eec3fb6933799792f6c908))
- **infra:** agregar backups automáticos de PostgreSQL, MongoDB y uploads ([ecce961](https://github.com/amaneiro7/inventarioapp-backend/commit/ecce9618a05a5a8657eda0a2f96453f192c19972))
- se auditoa mas cosas en la tabla de history y se implementa campos que solo un admin puede modificar en device ([4f03743](https://github.com/amaneiro7/inventarioapp-backend/commit/4f03743d1649e92cfc9e9206b47f988f717e54cd))
- **seeders:** agregar seeder de permisos para To-Do y Perfiles de Software ([d6049fa](https://github.com/amaneiro7/inventarioapp-backend/commit/d6049fa2b9403777bfe7c59f1a3df8873d2eb060))
- **seeders:** reorganizar grupos de permisos modulares y políticas de acceso ([c932066](https://github.com/amaneiro7/inventarioapp-backend/commit/c9320668a3939546bdd39b270bbb0febe699b37d))
- **shared:** agregar permisos, mensajes, mailer y soporte de auditoría ([dad93c4](https://github.com/amaneiro7/inventarioapp-backend/commit/dad93c4529fd4931eeec06cc11756811e50a1cef))
- **software-profiles:** implementar perfiles estándar de software y cumplimiento ([3f3a329](https://github.com/amaneiro7/inventarioapp-backend/commit/3f3a329f2e3f53ff518ecff6511fdefafec6b461))
- **todo:** agregar permiso cross-unit y proteger campos y borrado de tareas compartidas ([84412e1](https://github.com/amaneiro7/inventarioapp-backend/commit/84412e1c951a482cd59685e1eef8581b136b24c5))
- **todo:** implementar módulo To-Do cifrado, checklist, comentarios y carga masiva ([b0cf060](https://github.com/amaneiro7/inventarioapp-backend/commit/b0cf060aa7e98b280d2361c6b20ca5da63fbfea7))
- **todo:** restringir lotes y asignaciones al alcance jerárquico y ABAC ([e7ecf92](https://github.com/amaneiro7/inventarioapp-backend/commit/e7ecf9229c7c65509f6112c6d592469dafbde426))

### Correcciones

- **auth:** corregir permisos intercambiados entre HARDDRIVECAPACITIES y OPERATING_SYSTEM ([f2eae29](https://github.com/amaneiro7/inventarioapp-backend/commit/f2eae291bf3ac430e956b4532e0be45f01c58bac))
- cache en some entities y searchers ([03115e7](https://github.com/amaneiro7/inventarioapp-backend/commit/03115e782937122e90812b5fe5eb8b7ab258a263))
- correccion de autenticacion ([dfd280f](https://github.com/amaneiro7/inventarioapp-backend/commit/dfd280f2fcd2237643230d8e0fed20d735bf6640))
- **db:** corregir esquemas Sequelize, join de IP en DeviceAssociation y config test PostgreSQL ([6dfaa6d](https://github.com/amaneiro7/inventarioapp-backend/commit/6dfaa6dce8d3cc4f3b119d31b88f82d447f10272))
- enriquecimiento de history al unir mas auditoria ([b3efe74](https://github.com/amaneiro7/inventarioapp-backend/commit/b3efe741b30b53aeea8681a2432abf97231c15b3))
- migration known base ([2071800](https://github.com/amaneiro7/inventarioapp-backend/commit/20718003a840406960a92f1902d68922cbbc72ef))
- pre push husky ([ad2fe59](https://github.com/amaneiro7/inventarioapp-backend/commit/ad2fe593fe4aa6b2326a53dac642c4359537ef48))
- pre push husky ([b89ed9e](https://github.com/amaneiro7/inventarioapp-backend/commit/b89ed9e5e9839ff22cf7bb757a8f38de8823e4a2))
- se agregaron otros joins necesarios en employee location ([3b1b563](https://github.com/amaneiro7/inventarioapp-backend/commit/3b1b563d7d0a789624a37a08ac5c56606f8854b4))
- **sequelize:** retirar opción version:true para evitar propagación a tablas puente N:M ([001526b](https://github.com/amaneiro7/inventarioapp-backend/commit/001526bb17ce88a255a71613461f4852e9cb5c88))

### Rendimiento

- **shared:** evitar spread de acumulador en SequelizeCriteriaConverter ([f2bfbfc](https://github.com/amaneiro7/inventarioapp-backend/commit/f2bfbfc05490f77cfdfe6a8278099a3d0b6f1457))

### Documentación

- **examples:** agregar archivos Excel de ejemplo para carga masiva de To-Do ([6d33625](https://github.com/amaneiro7/inventarioapp-backend/commit/6d3362580414bc41f690ecfd0deaa15d49584c29))
- **roadmap:** actualizar roadmap con To-Do, Perfiles de Software y respaldos ([7e9710f](https://github.com/amaneiro7/inventarioapp-backend/commit/7e9710f95bc63b90359cbde4206d979fdd0330f3))
- **roadmap:** documentar guía de backups 3-2-1 y actualizar fases completadas ([73c6cb8](https://github.com/amaneiro7/inventarioapp-backend/commit/73c6cb8631e482b35558c57dda70d5d8294cf3b4))

### Pruebas

- **integration:** agregar pruebas HTTP, Sequelize y PostgreSQL real ([692e256](https://github.com/amaneiro7/inventarioapp-backend/commit/692e2566c85489dd494e123d3b7c73c3886f5119))
- **integration:** validar relaciones N:M, concurrencia optimista y ubicación anidada en PostgreSQL ([bc6bdf1](https://github.com/amaneiro7/inventarioapp-backend/commit/bc6bdf1eedc76bbb660735cb59bf7db642a0c583))
- **unit:** unificar carpeta access-control y ampliar cobertura de Location, User, Auth y KB/Software ([a827792](https://github.com/amaneiro7/inventarioapp-backend/commit/a827792f576a3068631cbf798a2f95470dde00c0))

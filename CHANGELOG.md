# Changelog

Todos los cambios relevantes de este proyecto se documentan aquí.

## [3.3.0](https://github.com/amaneiro7/inventarioapp-backend/compare/v3.3.0-rc.0...v3.3.0) (2026-12-26)

### Nuevas funcionalidades

- **auth:** implementar LdapActiveDirectoryService con ldapts y entorno LLDAP de desarrollo ([1e6e165](https://github.com/amaneiro7/inventarioapp-backend/commit/1e6e165cd0ecd377a10b269cba9979c95b03fa71))
- **auth:** separar identidad UserType (STAFF/PORTAL/SYSTEM) de Employee.type y agregar JIT LDAP ([d05f3c8](https://github.com/amaneiro7/inventarioapp-backend/commit/d05f3c8d1ed70cd039941c6c319f286104bec43a))
- **employee:** endurecer integridad referencial, diffs N:M y concurrencia optimista en Bloque 1B ([34e9e76](https://github.com/amaneiro7/inventarioapp-backend/commit/34e9e765c1acef4db95bdf3e719603e4eae8fc9a))
- **import:** implementar Fase 3 de importacion y sincronizacion masiva asistida de equipos con alias y reporte final ([fe066f2](https://github.com/amaneiro7/inventarioapp-backend/commit/fe066f22a17f16e8996c3c97e0976987ccff9826))
- **location:** agregar coordenadas en Site y habilitar ordenamiento en GET /locations ([b12fc18](https://github.com/amaneiro7/inventarioapp-backend/commit/b12fc186eb55f83e714c913fe6f73384e832341f))
- **ops:** activar REQUIRE_OPTIMISTIC_VERSION por defecto, scripts 3-2-1 y cierre de Fase 1 ([12e630e](https://github.com/amaneiro7/inventarioapp-backend/commit/12e630e19974f7b1158cbe399b9f94c1fe2ee391))

### Correcciones

- **auth:** endurecer login local/LDAP, transacciones de cuenta, cache y TokenDenylist ([9ea1a1d](https://github.com/amaneiro7/inventarioapp-backend/commit/9ea1a1d020e127779d1659ab28f0304fe4aba0fb))
- **device:** endurecer unicidad, borrado auditado, transacciones atomicas e historial en Bloque 2 ([9643845](https://github.com/amaneiro7/inventarioapp-backend/commit/964384582d9bde36b1e88f05646f4bc0e6d98517))
- **employee:** actualizar ubicacion atomicamente en UpdateEmployeeLocationOnDeviceChanged y agregar script diagnostico de correos ([32bab48](https://github.com/amaneiro7/inventarioapp-backend/commit/32bab482323f613509b3014b242f7865d7de71e8))
- **location:** corregir orden save/publish, cache de monitoreo, conteo distinct y consistencia en Bloque 3 ([de4de90](https://github.com/amaneiro7/inventarioapp-backend/commit/de4de906abf7bb103c31a0c289421fa0e3c1d371))
- **shared:** endurecer CORS, secretos, cache denylist, AppSettings, Criteria y monitoreo en Bloque 6 ([1308be1](https://github.com/amaneiro7/inventarioapp-backend/commit/1308be182f33b2bf261b01ce8907bcce9b197dc0))
- **shipment:** endurecer correlativo anual, filtros de marca, ModelSeries y borrado de procesadores en Bloque 4 ([86f3a16](https://github.com/amaneiro7/inventarioapp-backend/commit/86f3a164ee4d9cf373a4c35cd6dcd2dc0feafaa5))
- **software:** endurecer referencias, cache, validaciones Todo/KB y auditoria userId en Bloque 5 ([bfd368f](https://github.com/amaneiro7/inventarioapp-backend/commit/bfd368f9a1ddb499018212ebcc97abd0a1130550))
- **unidad:** corregir desactivacion, validacion jerarquica y consultas recursivas de Unidad ([e7b7ac1](https://github.com/amaneiro7/inventarioapp-backend/commit/e7b7ac15040e06095830cf65f61e6302675899fa))
- **user:** exponer userType en busquedas, proteger cuentas Admin/SYSTEM y agregar recuperacion break-glass ([4fe7dc8](https://github.com/amaneiro7/inventarioapp-backend/commit/4fe7dc82bb99d9cad1f619d4b0b2c4b96c7d9459))

### Mantenimiento

- **repo:** estandarizar finales de linea LF en gitattributes y prettierrc ([15743a3](https://github.com/amaneiro7/inventarioapp-backend/commit/15743a343390a018c642b763fca7716c4c424778))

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

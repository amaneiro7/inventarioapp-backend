'use strict'

const crypto = require('node:crypto')

const manualsToSeed = [
	{
		title: 'Manual de Instalación: Suite Ofimática (Microsoft 365 y LibreOffice)',
		slug: 'instalacion-ofimatica-microsoft-365-libreoffice',
		summary:
			'Procedimiento estándar de referencia para preparar, instalar, activar y validar herramientas de ofimática en estaciones de trabajo corporativas.',
		manualType: 'INSTALLATION',
		format: 'MARKDOWN',
		documentVersion: '1.0',
		status: 'PUBLISHED',
		content: `# Manual de Instalación: Suite Ofimática

## 1. Objetivo y Alcance
Estandarizar la instalación de la suite ofimática en equipos nuevos o formateados según el perfil asignado al colaborador:
- **Microsoft 365 Apps for Enterprise:** usuarios con licencia corporativa asignada.
- **LibreOffice:** estaciones operativas sin requerimiento de licencia Microsoft 365 o equipos Linux.

## 2. Prerrequisitos
1. Sesión iniciada con cuenta de **Administrador local** o usuario con privilegios de instalación.
2. Conexión estable a la red corporativa o acceso a repositorio interno de instaladores.
3. Verificar al menos **10 GB** de espacio libre en disco y desinstalación de versiones antiguas conflictivas.
4. Registrar el equipo en el inventario con sistema operativo y arquitectura actualizados.

## 3. Instalación de Microsoft 365 Apps for Enterprise
1. Descargar el paquete aprobado desde el portal de TI o ejecutar el instalador **Office Deployment Tool (ODT)** con el archivo \`configuration-corp.xml\`.
2. Ejecutar en consola con privilegios elevados:
   \`\`\`powershell
   setup.exe /configure configuration-corp.xml
   \`\`\`
3. Esperar a que finalice la instalación en segundo plano sin apagar ni suspender el equipo.
4. Abrir **Word** o **Excel** e iniciar sesión con el correo corporativo del usuario asignado para completar la activación de licencia.
5. Confirmar en **Archivo -> Cuenta** que aparece el estado **Producto activado** y habilitar actualizaciones automáticas.

## 4. Instalación de LibreOffice (Alternativa Open Source)
1. Obtener el instalador MSI oficial (64 bits para Windows) o paquete de repositorio en Linux (\`apt install libreoffice\` en Ubuntu/Debian).
2. En Windows, ejecutar instalación estándar o silenciosa:
   \`\`\`powershell
   msiexec /i LibreOffice_Win_x64.msi /qn ALLUSERS=1
   \`\`\`
3. Configurar los formatos predeterminados de guardado si el área intercambia archivos frecuentemente con Microsoft Office (\`.docx\`, \`.xlsx\`).

## 5. Verificación y Cierre
- Comprobar la apertura correcta de Word/Writer, Excel/Calc y PowerPoint/Impress.
- Asociar la asignación de software en el sistema de inventario (\`software-assignments\`) vinculando el equipo y la licencia correspondiente.`,
		categoryIds: ['1', '3', '4'],
		softwareNames: ['Microsoft 365 Apps for Enterprise', 'LibreOffice'],
		osFamilies: ['windows-11', 'windows-10', 'ubuntu']
	},
	{
		title: 'Guía de Instalación: Acceso Remoto (AnyDesk / RustDesk) y VPN Corporativa',
		slug: 'instalacion-acceso-remoto-y-vpn-corporativa',
		summary:
			'Guía paso a paso para instalar y configurar las herramientas oficiales de soporte remoto y acceso VPN en computadoras y laptops.',
		manualType: 'INSTALLATION',
		format: 'MARKDOWN',
		documentVersion: '1.0',
		status: 'PUBLISHED',
		content: `# Guía de Instalación: Acceso Remoto y VPN Corporativa

## 1. Propósito
Garantizar que todo equipo corporativo cuente con un canal seguro y aprobado de soporte técnico remoto y conectividad VPN antes de ser entregado al usuario final.

## 2. Herramientas Cubiertas
- **AnyDesk** / **RustDesk:** asistencia remota por mesa de ayuda.
- **FortiClient VPN** / **OpenVPN Connect:** túnel cifrado hacia servicios internos.

> **Nota de seguridad:** El uso de **TeamViewer** está restringido exclusivamente a casos aprobados de soporte con proveedores externos.

## 3. Instalación de Soporte Remoto (AnyDesk / RustDesk)
1. Ejecutar el instalador aprobado como **Administrador**.
2. Marcar la opción de instalación como **servicio del sistema** para permitir soporte en pantallas de inicio de sesión o elevación UAC.
3. Configurar acceso desatendido únicamente en equipos autorizados con contraseña robusta gestionada por TI (no usar contraseñas genéricas).
4. En **RustDesk**, verificar que la dirección de **ID Server / Relay Server** apunte al servidor interno corporativo.
5. Anotar el ID remoto en la ficha/observación correspondiente o validar que responde desde el equipo de soporte.

## 4. Instalación y Configuración de VPN
### Opción A: FortiClient VPN
1. Instalar el paquete **FortiClient VPN Only** (sin módulos adicionales no licenciados).
2. Crear nueva conexión:
   - **Nombre:** VPN Corporativa
   - **Remote Gateway:** dirección asignada por Redes
   - **Puerto:** \`443\` (o puerto configurado por infraestructura)
3. Validar conectividad iniciando sesión con credenciales corporativas / MFA.

### Opción B: OpenVPN Connect
1. Instalar **OpenVPN Connect** y abrir la consola del cliente.
2. Importar el perfil individual \`.ovpn\` emitido para el usuario (nunca reutilizar certificados entre usuarios).
3. Probar conexión y verificar resolución DNS interna (\`nslookup\` / acceso a aplicaciones internas).

## 5. Lista de Verificación Final
- [ ] Cliente de soporte remoto ejecutándose como servicio.
- [ ] Túnel VPN probado con prueba de acceso a recurso interno.
- [ ] Software asignado en el módulo de inventario al equipo correspondiente.`,
		categoryIds: ['1', '2', '3', '4'],
		softwareNames: ['AnyDesk', 'RustDesk', 'FortiClient VPN', 'OpenVPN Connect'],
		osFamilies: ['windows-11', 'windows-10', 'ubuntu']
	}
]

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const users = await queryInterface.sequelize.query(
				'SELECT id FROM users ORDER BY CASE WHEN role_id = 1 THEN 0 ELSE 1 END, created_at ASC LIMIT 1',
				{ type: Sequelize.QueryTypes.SELECT, transaction }
			)
			if (users.length === 0) {
				console.warn(
					'[seed_reference_installation_manuals] No existen usuarios en la tabla users; se omite la creación de manuales de referencia.'
				)
				await transaction.commit()
				return
			}
			const authorUserId = users[0].id

			const existingManualRows = await queryInterface.sequelize.query('SELECT id, slug FROM manuals', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const manualIdBySlug = new Map(existingManualRows.map(row => [row.slug, row.id]))

			const categoryRows = await queryInterface.sequelize.query('SELECT id FROM categories', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const validCategoryIds = new Set(categoryRows.map(row => row.id))

			const softwareRows = await queryInterface.sequelize.query('SELECT id, name FROM softwares', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const softwareIdByName = new Map(softwareRows.map(row => [row.name, row.id]))

			const osFamilyRows = await queryInterface.sequelize.query('SELECT id FROM operating_systems', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const validOsFamilyIds = new Set(osFamilyRows.map(row => row.id))

			const now = new Date()
			const newManuals = []

			for (const manual of manualsToSeed) {
				if (!manualIdBySlug.has(manual.slug)) {
					const id = crypto.randomUUID()
					manualIdBySlug.set(manual.slug, id)
					newManuals.push({
						id,
						title: manual.title,
						slug: manual.slug,
						summary: manual.summary,
						manual_type: manual.manualType,
						format: manual.format,
						content: manual.content,
						file_path: null,
						original_file_name: null,
						file_size_bytes: null,
						mime_type: null,
						document_version: manual.documentVersion,
						status: manual.status,
						author_user_id: authorUserId,
						updated_by_user_id: authorUserId,
						published_at: manual.status === 'PUBLISHED' ? now : null,
						version: 0,
						created_at: now,
						updated_at: now
					})
				}
			}

			if (newManuals.length > 0) {
				await queryInterface.bulkInsert('manuals', newManuals, { transaction })
			}

			const seedRelations = async ({ tableName, rightCol, getPairs }) => {
				const existingRows = await queryInterface.sequelize.query(
					`SELECT manual_id, ${rightCol} FROM ${tableName}`,
					{ type: Sequelize.QueryTypes.SELECT, transaction }
				)
				const existingKeys = new Set(existingRows.map(row => `${row.manual_id}::${row[rightCol]}`))
				const rowsToInsert = []

				for (const manual of manualsToSeed) {
					const manualId = manualIdBySlug.get(manual.slug)
					if (!manualId) continue

					for (const rightId of getPairs(manual)) {
						const key = `${manualId}::${rightId}`
						if (existingKeys.has(key)) continue
						existingKeys.add(key)
						rowsToInsert.push({
							manual_id: manualId,
							[rightCol]: rightId,
							created_at: now,
							updated_at: now
						})
					}
				}

				if (rowsToInsert.length > 0) {
					await queryInterface.bulkInsert(tableName, rowsToInsert, { transaction })
				}
			}

			await seedRelations({
				tableName: 'manual_categories',
				rightCol: 'category_id',
				getPairs: manual => manual.categoryIds.filter(id => validCategoryIds.has(id))
			})

			await seedRelations({
				tableName: 'manual_software',
				rightCol: 'software_id',
				getPairs: manual => manual.softwareNames.map(name => softwareIdByName.get(name)).filter(Boolean)
			})

			await seedRelations({
				tableName: 'manual_os_families',
				rightCol: 'operating_system_family_id',
				getPairs: manual => manual.osFamilies.filter(id => validOsFamilyIds.has(id))
			})

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	},

	async down(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.bulkDelete(
				'manuals',
				{
					slug: { [Sequelize.Op.in]: manualsToSeed.map(item => item.slug) }
				},
				{ transaction }
			)
			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

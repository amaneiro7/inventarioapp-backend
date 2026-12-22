'use strict'

const crypto = require('node:crypto')

const softwareCatalog = [
	{
		name: 'Microsoft 365 Apps for Enterprise',
		publisher: 'Microsoft',
		softwareType: 'OFFICE',
		licenseModel: 'SUBSCRIPTION',
		approvalStatus: 'APPROVED',
		officialUrl: 'https://www.microsoft.com/microsoft-365',
		description: 'Suite ofimática corporativa (Word, Excel, PowerPoint, Outlook, Teams).',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10', 'macos']
	},
	{
		name: 'LibreOffice',
		publisher: 'The Document Foundation',
		softwareType: 'OFFICE',
		licenseModel: 'OPEN_SOURCE',
		approvalStatus: 'APPROVED',
		officialUrl: 'https://www.libreoffice.org',
		description: 'Suite ofimática libre compatible con documentos OpenDocument y Microsoft Office.',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10', 'ubuntu', 'debian', 'macos']
	},
	{
		name: 'ESET Endpoint Security',
		publisher: 'ESET',
		softwareType: 'ANTIVIRUS',
		licenseModel: 'SUBSCRIPTION',
		approvalStatus: 'APPROVED',
		officialUrl: 'https://www.eset.com',
		description:
			'Protección antimalware, firewall corporativo y control de dispositivos para estaciones de trabajo.',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10', 'windows-7', 'ubuntu']
	},
	{
		name: 'AnyDesk',
		publisher: 'AnyDesk Software GmbH',
		softwareType: 'REMOTE_ACCESS',
		licenseModel: 'SUBSCRIPTION',
		approvalStatus: 'APPROVED',
		officialUrl: 'https://anydesk.com',
		description: 'Herramienta estándar de soporte técnico y asistencia remota para usuarios.',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10', 'windows-7', 'ubuntu', 'macos']
	},
	{
		name: 'RustDesk',
		publisher: 'RustDesk',
		softwareType: 'REMOTE_ACCESS',
		licenseModel: 'OPEN_SOURCE',
		approvalStatus: 'APPROVED',
		officialUrl: 'https://rustdesk.com',
		description: 'Cliente de escritorio remoto de código abierto con soporte para servidor propio.',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10', 'ubuntu', 'debian', 'macos']
	},
	{
		name: 'Google Chrome Enterprise',
		publisher: 'Google',
		softwareType: 'UTILITY',
		licenseModel: 'FREEWARE',
		approvalStatus: 'APPROVED',
		officialUrl: 'https://chromeenterprise.google',
		description: 'Navegador web empresarial con soporte de políticas GPO y actualizaciones administradas.',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10', 'ubuntu', 'debian', 'macos']
	},
	{
		name: '7-Zip',
		publisher: 'Igor Pavlov',
		softwareType: 'UTILITY',
		licenseModel: 'OPEN_SOURCE',
		approvalStatus: 'APPROVED',
		officialUrl: 'https://www.7-zip.org',
		description: 'Compresor y descompresor de archivos (.zip, .7z, .rar, .tar) de uso general.',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10', 'windows-7', 'windows-server-2019', 'windows-server-2022']
	},
	{
		name: 'Adobe Acrobat Reader DC',
		publisher: 'Adobe',
		softwareType: 'UTILITY',
		licenseModel: 'FREEWARE',
		approvalStatus: 'APPROVED',
		officialUrl: 'https://get.adobe.com/reader',
		description: 'Visor estándar de documentos PDF y formularios con firma electrónica.',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10', 'macos']
	},
	{
		name: 'FortiClient VPN',
		publisher: 'Fortinet',
		softwareType: 'NETWORK',
		licenseModel: 'FREEWARE',
		approvalStatus: 'APPROVED',
		officialUrl: 'https://www.fortinet.com',
		description: 'Cliente VPN SSL/IPsec para conexión segura hacia la red corporativa.',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10', 'macos']
	},
	{
		name: 'OpenVPN Connect',
		publisher: 'OpenVPN Inc.',
		softwareType: 'NETWORK',
		licenseModel: 'FREEWARE',
		approvalStatus: 'APPROVED',
		officialUrl: 'https://openvpn.net',
		description: 'Cliente VPN oficial basado en perfiles .ovpn para acceso remoto seguro.',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10', 'ubuntu', 'macos']
	},
	{
		name: 'pgAdmin 4',
		publisher: 'PostgreSQL Global Development Group',
		softwareType: 'DATABASE',
		licenseModel: 'OPEN_SOURCE',
		approvalStatus: 'APPROVED',
		officialUrl: 'https://www.pgadmin.org',
		description: 'Herramienta gráfica de administración y consulta para bases de datos PostgreSQL.',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10', 'ubuntu', 'debian', 'macos']
	},
	{
		name: 'SAP GUI for Windows',
		publisher: 'SAP SE',
		softwareType: 'ERP',
		licenseModel: 'PERPETUAL',
		approvalStatus: 'APPROVED',
		officialUrl: 'https://support.sap.com',
		description: 'Cliente de escritorio para acceso al sistema ERP corporativo.',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10']
	},
	{
		name: 'HP Universal Print Driver',
		publisher: 'HP Inc.',
		softwareType: 'DRIVER',
		licenseModel: 'FREEWARE',
		approvalStatus: 'APPROVED',
		officialUrl: 'https://www.hp.com',
		description: 'Controlador unificado PCL6/PS para impresoras láser y multifuncionales en red.',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10', 'windows-server-2019', 'windows-server-2022']
	},
	{
		name: 'TeamViewer',
		publisher: 'TeamViewer SE',
		softwareType: 'REMOTE_ACCESS',
		licenseModel: 'SUBSCRIPTION',
		approvalStatus: 'RESTRICTED',
		officialUrl: 'https://www.teamviewer.com',
		description: 'Uso restringido únicamente a proveedores externos autorizados; preferir AnyDesk o RustDesk.',
		isActive: true,
		osFamilies: ['windows-11', 'windows-10', 'macos']
	}
]

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const existingSoftwareRows = await queryInterface.sequelize.query('SELECT id, name FROM softwares', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const softwareIdByName = new Map(existingSoftwareRows.map(row => [row.name, row.id]))

			const osFamilyRows = await queryInterface.sequelize.query('SELECT id FROM operating_systems', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const validOsFamilyIds = new Set(osFamilyRows.map(row => row.id))

			const now = new Date()
			const newSoftwares = []

			for (const item of softwareCatalog) {
				if (!softwareIdByName.has(item.name)) {
					const id = crypto.randomUUID()
					softwareIdByName.set(item.name, id)
					newSoftwares.push({
						id,
						name: item.name,
						publisher: item.publisher,
						software_type: item.softwareType,
						license_model: item.licenseModel,
						approval_status: item.approvalStatus,
						official_url: item.officialUrl,
						description: item.description,
						is_active: item.isActive,
						version: 0,
						created_at: now,
						updated_at: now
					})
				}
			}

			if (newSoftwares.length > 0) {
				await queryInterface.bulkInsert('softwares', newSoftwares, { transaction })
			}

			const existingCompatRows = await queryInterface.sequelize.query(
				'SELECT software_id, operating_system_family_id FROM software_os_compatibility',
				{ type: Sequelize.QueryTypes.SELECT, transaction }
			)
			const existingCompatKeys = new Set(
				existingCompatRows.map(row => `${row.software_id}::${row.operating_system_family_id}`)
			)

			const compatRows = []
			for (const item of softwareCatalog) {
				const softwareId = softwareIdByName.get(item.name)
				if (!softwareId) continue

				for (const osFamilyId of item.osFamilies) {
					if (!validOsFamilyIds.has(osFamilyId)) continue
					const key = `${softwareId}::${osFamilyId}`
					if (existingCompatKeys.has(key)) continue
					existingCompatKeys.add(key)
					compatRows.push({
						software_id: softwareId,
						operating_system_family_id: osFamilyId,
						created_at: now,
						updated_at: now
					})
				}
			}

			if (compatRows.length > 0) {
				await queryInterface.bulkInsert('software_os_compatibility', compatRows, { transaction })
			}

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
				'softwares',
				{
					name: { [Sequelize.Op.in]: softwareCatalog.map(item => item.name) }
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

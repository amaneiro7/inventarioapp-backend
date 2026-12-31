'use strict'

const crypto = require('node:crypto')

const UNSCOPED_HELPDESK_POLICY_NAMES = [
	'Perfil Mesa de Ayuda - Seguridad Corporativa',
	'Perfil Mesa de Ayuda - Soporte Resolutor',
	'Perfil Mesa de Ayuda - Helpdesk Nivel 1',
	'Perfil Mesa de Ayuda - Helpdesk Nivel 1 (Con Plantillas)',
	'Perfil Mesa de Ayuda - Supervisor / Dashboard',
	'Perfil Mesa de Ayuda - Aprobador de Área',
	'Perfil Mesa de Ayuda - Coordinador'
]

/**
 * Grupos modulares de permisos por área/cargo (sin crear access_policies).
 * El administrador los asigna desde la UI a la unidad/cargo/rol correspondiente.
 * Todas las descripciones cumplen <= 255 caracteres.
 */
const DEPARTMENT_PERMISSION_GROUPS = [
	{
		name: 'RRHH - Analista de Personal',
		description:
			'Permite gestionar empleados, cargos y unidades, consultar ubicaciones y abrir tickets propios o en nombre de terceros.',
		permissions: [
			'employees:read-list',
			'employees:read',
			'employees:download',
			'employees:create',
			'employees:update',
			'employees:delete',
			'cargos:read-list',
			'cargos:read',
			'cargos:create',
			'cargos:update',
			'unidades:read-list',
			'unidades:read',
			'unidades:create',
			'unidades:update',
			'locations:read-list',
			'locations:read',
			'sites:read-list',
			'sites:read',
			'settings:read-allowed-domains',
			'ticket-catalog:read-portal',
			'tickets:read-own',
			'tickets:create',
			'tickets:create-on-behalf'
		]
	},
	{
		name: 'RRHH - Coordinador / Gerente',
		description:
			'Permite editar campos críticos de empleados, ver dashboard e historial y aprobar o supervisar tickets de RRHH.',
		permissions: [
			'employees:edit-immutable-fields',
			'dashboard:read-employee-dashboard',
			'history:read-list',
			'tickets:read-list',
			'tickets:read',
			'tickets:approve'
		]
	},
	{
		name: 'Editor Crítico de Empleados',
		description:
			'Permite modificar campos inmutables de empleados (código, cédula, nacionalidad y nombre de usuario) sin acceso a equipos.',
		permissions: ['employees:edit-immutable-fields']
	},
	{
		name: 'Seguridad de Datos - Operador Antivirus',
		description:
			'Permite ver equipos sin antivirus, asignar/revocar software y perfiles, atender tareas To-Do de Seguridad y abrir tickets.',
		permissions: [
			'devices:read-list',
			'devices:read',
			'employees:read-list',
			'employees:read',
			'locations:read-list',
			'locations:read',
			'software:read-list',
			'software:read',
			'software-licenses:read-list',
			'software-licenses:read',
			'software-assignments:read-list',
			'software-assignments:read',
			'software-assignments:assign',
			'software-assignments:unassign',
			'software-profiles:read-list',
			'software-profiles:read',
			'software-profiles:apply',
			'todos:read-list',
			'todos:read',
			'todos:claim',
			'todos:update',
			'ticket-catalog:read-portal',
			'tickets:read-own',
			'tickets:create',
			'tickets:create-on-behalf'
		]
	},
	{
		name: 'Seguridad de Datos - Auditor / Supervisor',
		description:
			'Permite auditar inventario, software, historial, dashboards y supervisar tickets transversalmente en solo lectura.',
		permissions: [
			'devices:read-list',
			'devices:read',
			'devices:download',
			'employees:read-list',
			'employees:read',
			'locations:read-list',
			'locations:read',
			'software:read-list',
			'software:read',
			'software-licenses:read-list',
			'software-licenses:read',
			'software-assignments:read-list',
			'software-assignments:read',
			'software-profiles:read-list',
			'software-profiles:read',
			'history:read-list',
			'history:read-dashboard',
			'tickets:read-list',
			'tickets:read',
			'tickets:read-dashboard',
			'tickets:manage-cross-unit'
		]
	},
	{
		name: 'Gestor de Envíos y Logística',
		description:
			'Permite crear y actualizar envíos de equipos y consultar inventario, ubicaciones, sitios, ciudades, estados y regiones.',
		permissions: [
			'shipments:read-list',
			'shipments:read',
			'shipments:create',
			'shipments:update',
			'devices:read-list',
			'devices:read',
			'locations:read-list',
			'locations:read',
			'sites:read-list',
			'sites:read',
			'cities:read-list',
			'states:read-list',
			'regions:read-list'
		]
	},
	{
		name: 'Redes y Telecomunicaciones - Operador',
		description: 'Permite gestionar ubicaciones, sitios y enlaces ISP y consultar monitoreo de red y equipos.',
		permissions: [
			'locations:read-list',
			'locations:read',
			'locations:create',
			'locations:update',
			'locations:read-ping-status',
			'locations:read-monitoring-dashboard',
			'locations:read-monitoring-by-state-dashboard',
			'locations:read-monitoring-by-location-dashboard',
			'isp-links:read-list',
			'isp-links:read',
			'isp-links:create',
			'isp-links:update',
			'sites:read-list',
			'sites:read',
			'sites:create',
			'sites:update',
			'cities:read-list',
			'cities:read',
			'states:read-list',
			'regions:read-list',
			'administrative-regions:read-list',
			'operational-status:read-list',
			'type-of-sites:read-list',
			'devices:read-list',
			'devices:read',
			'devices:read-ping-status',
			'devices:read-monitoring-dashboard'
		]
	},
	{
		name: 'Auditoría / Contraloría (Solo Lectura)',
		description:
			'Acceso global de solo lectura a inventario, empleados, ubicaciones, software, envíos, historial y dashboards.',
		permissions: [
			'devices:read-list',
			'devices:read',
			'devices:download',
			'employees:read-list',
			'employees:read',
			'employees:download',
			'locations:read-list',
			'locations:read',
			'sites:read-list',
			'sites:read',
			'software:read-list',
			'software:read',
			'software-licenses:read-list',
			'software-licenses:read',
			'software-assignments:read-list',
			'software-assignments:read',
			'software-profiles:read-list',
			'software-profiles:read',
			'shipments:read-list',
			'shipments:read',
			'history:read-list',
			'history:read-dashboard',
			'dashboard:read',
			'dashboard:read-computer-dashboard',
			'dashboard:read-employee-dashboard',
			'dashboard:read-monitor-dashboard',
			'dashboard:read-printer-dashboard',
			'dashboard:read-parts-dashboard',
			'dashboard:read-finantial-printer-dashboard',
			'dashboard:read-hardware-evaluation-dashboard',
			'status:read-dashboard'
		]
	}
]

const SECURITY_COMPLIANCE_SETTINGS = [
	{
		key: 'SECURITY_ANTIVIRUS_ALERT_ENABLED',
		value: 'false',
		type: 'boolean',
		name: 'Activar Alertas Automáticas de Antivirus',
		description:
			'Genera automáticamente una tarea To-Do para Seguridad al desplegar o activar un equipo sin antivirus asignado.',
		group: 'security_compliance',
		is_editable: true,
		is_protected: false
	},
	{
		key: 'SECURITY_ANTIVIRUS_UNIDAD_ID',
		value: '',
		type: 'string',
		name: 'Unidad Organizativa de Seguridad (Antivirus)',
		description:
			'UUID de la unidad de Seguridad que recibirá automáticamente las tareas pendientes de instalación de antivirus.',
		group: 'security_compliance',
		is_editable: true,
		is_protected: false
	},
	{
		key: 'SECURITY_ANTIVIRUS_SOFTWARE_ID',
		value: '',
		type: 'string',
		name: 'Software Antivirus Corporativo Objetivo',
		description:
			'UUID opcional del software antivirus específico a exigir. Si está vacío, se valida cualquier software activo de tipo ANTIVIRUS.',
		group: 'security_compliance',
		is_editable: true,
		is_protected: false
	},
	{
		key: 'SECURITY_ANTIVIRUS_NOTIFY_EMAIL',
		value: '',
		type: 'string',
		name: 'Correo de Alerta de Antivirus (Seguridad)',
		description:
			'Correo opcional al que se enviará aviso cuando se genere una tarea automática de instalación de antivirus.',
		group: 'security_compliance',
		is_editable: true,
		is_protected: false
	}
]

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const now = new Date()

			// 1. Limpieza de seguridad: eliminar copias comodín (null/null/null) si 20261230000100 ya corrió antes
			const unscopedPolicies = await queryInterface.sequelize.query(
				`SELECT id FROM access_policies
				 WHERE name IN (:names)
				   AND role_id IS NULL
				   AND cargo_id IS NULL
				   AND unidad_id IS NULL`,
				{
					replacements: { names: UNSCOPED_HELPDESK_POLICY_NAMES },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const unscopedIds = unscopedPolicies.map(p => p.id)
			if (unscopedIds.length > 0) {
				await queryInterface.bulkDelete(
					'access_policy_group',
					{ access_policy_id: unscopedIds },
					{ transaction }
				)
				await queryInterface.bulkDelete('access_policies', { id: unscopedIds }, { transaction })
			}

			// 2. Cargar permisos y grupos existentes
			const permRows = await queryInterface.sequelize.query('SELECT id, name FROM permissions', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const permIdByName = new Map(permRows.map(row => [row.name, row.id]))

			const groupRows = await queryInterface.sequelize.query('SELECT id, name FROM permission_groups', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const groupIdByName = new Map(groupRows.map(row => [row.name, row.id]))

			// 3. Crear grupos modulares faltantes (sin crear access_policies)
			const groupsToInsert = []
			for (const group of DEPARTMENT_PERMISSION_GROUPS) {
				if (!groupIdByName.has(group.name)) {
					const groupId = crypto.randomUUID()
					groupIdByName.set(group.name, groupId)
					groupsToInsert.push({
						id: groupId,
						name: group.name,
						description: group.description,
						version: 0,
						created_at: now,
						updated_at: now
					})
				}
			}
			if (groupsToInsert.length > 0) {
				await queryInterface.bulkInsert('permission_groups', groupsToInsert, { transaction })
			}

			// 4. Vincular permisos existentes sin duplicar filas
			const existingPermLinks = await queryInterface.sequelize.query(
				'SELECT permission_group_id, permission_id FROM asignacion_permiso_grupo',
				{ type: Sequelize.QueryTypes.SELECT, transaction }
			)
			const permLinkSet = new Set(existingPermLinks.map(l => `${l.permission_group_id}::${l.permission_id}`))
			const permLinksToInsert = []

			for (const group of DEPARTMENT_PERMISSION_GROUPS) {
				const gid = groupIdByName.get(group.name)
				if (!gid) continue
				for (const permName of group.permissions) {
					const pid = permIdByName.get(permName)
					if (!pid) continue
					const key = `${gid}::${pid}`
					if (!permLinkSet.has(key)) {
						permLinkSet.add(key)
						permLinksToInsert.push({
							permission_group_id: gid,
							permission_id: pid,
							created_at: now,
							updated_at: now
						})
					}
				}
			}
			if (permLinksToInsert.length > 0) {
				await queryInterface.bulkInsert('asignacion_permiso_grupo', permLinksToInsert, { transaction })
			}

			// 5. Insertar configuraciones de cumplimiento de antivirus de forma idempotente
			const settingRows = await queryInterface.sequelize.query('SELECT key FROM settings WHERE key IN (:keys)', {
				replacements: { keys: SECURITY_COMPLIANCE_SETTINGS.map(s => s.key) },
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const existingSettingKeys = new Set(settingRows.map(s => s.key))
			const settingsToInsert = SECURITY_COMPLIANCE_SETTINGS.filter(s => !existingSettingKeys.has(s.key))
			if (settingsToInsert.length > 0) {
				await queryInterface.bulkInsert('settings', settingsToInsert, { transaction })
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
			const groupNames = DEPARTMENT_PERMISSION_GROUPS.map(g => g.name)
			const groupRows = await queryInterface.sequelize.query(
				'SELECT id FROM permission_groups WHERE name IN (:names)',
				{
					replacements: { names: groupNames },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const groupIds = groupRows.map(r => r.id)
			if (groupIds.length > 0) {
				await queryInterface.bulkDelete(
					'asignacion_permiso_grupo',
					{ permission_group_id: groupIds },
					{ transaction }
				)
				await queryInterface.bulkDelete(
					'access_policy_group',
					{ permission_group_id: groupIds },
					{ transaction }
				)
				await queryInterface.bulkDelete('permission_groups', { id: groupIds }, { transaction })
			}

			await queryInterface.bulkDelete(
				'settings',
				{ key: SECURITY_COMPLIANCE_SETTINGS.map(s => s.key) },
				{ transaction }
			)

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

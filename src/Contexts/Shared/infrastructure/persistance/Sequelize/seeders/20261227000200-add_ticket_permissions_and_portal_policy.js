'use strict'

const crypto = require('node:crypto')

const PORTAL_ROLE_ID = 8

const PERMISSIONS_TO_SEED = [
	{
		name: 'ticket-catalog:read-portal',
		description: 'Permite consultar el catálogo de servicios de tickets disponible para el usuario.'
	},
	{
		name: 'ticket-catalog:read-list',
		description: 'Permite consultar el catálogo completo de áreas, categorías, plantillas y reglas de tickets.'
	},
	{
		name: 'ticket-catalog:manage',
		description: 'Permite crear, editar y desactivar áreas, categorías, plantillas y reglas de enrutamiento.'
	},
	{
		name: 'tickets:read-own',
		description: 'Permite consultar y seguir los tickets reportados por el usuario o donde sea afectado.'
	},
	{
		name: 'tickets:read-list',
		description: 'Permite listar la cola de tickets de la unidad o estructura permitida.'
	},
	{
		name: 'tickets:read',
		description: 'Permite consultar el detalle completo de un ticket autorizado.'
	},
	{
		name: 'tickets:create',
		description: 'Permite crear tickets propios desde el catálogo de servicios.'
	},
	{
		name: 'tickets:create-on-behalf',
		description: 'Permite crear tickets en nombre de otro empleado (Helpdesk / Seguridad de Datos).'
	},
	{
		name: 'tickets:claim',
		description: 'Permite tomar tickets abiertos de la cola resolutora.'
	},
	{
		name: 'tickets:assign',
		description: 'Permite asignar o reasignar tickets a técnicos específicos.'
	},
	{
		name: 'tickets:update',
		description: 'Permite actualizar progreso, checklist, comentarios y espera de usuario en un ticket.'
	},
	{
		name: 'tickets:redirect',
		description: 'Permite redirigir o recategorizar tickets hacia otra área/unidad resolutora.'
	},
	{
		name: 'tickets:resolve',
		description: 'Permite resolver tickets documentando la solución aplicada.'
	},
	{
		name: 'tickets:close',
		description: 'Permite cerrar formalmente tickets resueltos.'
	},
	{
		name: 'tickets:cancel',
		description: 'Permite anular tickets (o anular y derivar uno nuevo vinculado).'
	},
	{
		name: 'tickets:approve',
		description: 'Permite aprobar o rechazar solicitudes de tickets que requieren autorización previa.'
	},
	{
		name: 'tickets:comment-internal',
		description: 'Permite publicar y visualizar notas internas no visibles para el solicitante.'
	},
	{
		name: 'tickets:manage-cross-unit',
		description: 'Permite ver y gestionar tickets de unidades fuera de la jerarquía directa.'
	},
	{
		name: 'tickets:read-dashboard',
		description: 'Permite consultar indicadores SLA, volumen y métricas gerenciales de tickets.'
	}
]

const MODULAR_GROUPS = [
	{
		name: 'Portal de Tickets',
		description: 'Permite consultar el catálogo de servicios, crear tickets propios y dar seguimiento a sus casos.',
		permissions: ['ticket-catalog:read-portal', 'tickets:read-own', 'tickets:create']
	},
	{
		name: 'Creador Corporativo de Tickets',
		description: 'Permite abrir tickets en nombre de otro empleado (uso típico: Seguridad de Datos y delegados).',
		permissions: ['tickets:create-on-behalf']
	},
	{
		name: 'Agente de Tickets',
		description: 'Permite atender, tomar, actualizar, redirigir y resolver tickets de la unidad resolutora.',
		permissions: [
			'ticket-catalog:read-list',
			'tickets:read-list',
			'tickets:read',
			'tickets:claim',
			'tickets:update',
			'tickets:redirect',
			'tickets:resolve',
			'tickets:comment-internal'
		]
	},
	{
		name: 'Helpdesk Nivel 1',
		description:
			'Permite registrar tickets por llamada/correo, redirigir casos y resolver en primer contacto según plantilla.',
		permissions: [
			'ticket-catalog:read-list',
			'tickets:read-list',
			'tickets:read',
			'tickets:create-on-behalf',
			'tickets:claim',
			'tickets:redirect',
			'tickets:resolve',
			'tickets:cancel',
			'tickets:comment-internal',
			'tickets:manage-cross-unit'
		]
	},
	{
		name: 'Coordinador de Tickets',
		description: 'Permite asignar técnicos, aprobar solicitudes, cerrar/anular casos y consultar métricas SLA.',
		permissions: ['tickets:assign', 'tickets:approve', 'tickets:close', 'tickets:cancel', 'tickets:read-dashboard']
	},
	{
		name: 'Líder de Catálogo de Tickets',
		description: 'Permite administrar áreas, categorías, plantillas, SLAs y reglas de enrutamiento de tickets.',
		permissions: ['ticket-catalog:read-list', 'ticket-catalog:manage']
	}
]

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const now = new Date()

			// 1. Insertar permisos faltantes
			const existingPermRows = await queryInterface.sequelize.query('SELECT id, name FROM permissions', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const permIdByName = new Map(existingPermRows.map(row => [row.name, row.id]))

			const missingPerms = []
			for (const perm of PERMISSIONS_TO_SEED) {
				if (!permIdByName.has(perm.name)) {
					const id = crypto.randomUUID()
					permIdByName.set(perm.name, id)
					missingPerms.push({
						id,
						name: perm.name,
						description: perm.description,
						created_at: now,
						updated_at: now
					})
				}
			}
			if (missingPerms.length > 0) {
				await queryInterface.bulkInsert('permissions', missingPerms, { transaction })
			}

			// 2. Crear grupos modulares faltantes
			const existingGroupRows = await queryInterface.sequelize.query('SELECT id, name FROM permission_groups', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const groupIdByName = new Map(existingGroupRows.map(row => [row.name, row.id]))

			const missingGroups = []
			for (const group of MODULAR_GROUPS) {
				if (!groupIdByName.has(group.name)) {
					const id = crypto.randomUUID()
					groupIdByName.set(group.name, id)
					missingGroups.push({
						id,
						name: group.name,
						description: group.description,
						version: 0,
						created_at: now,
						updated_at: now
					})
				}
			}
			if (missingGroups.length > 0) {
				await queryInterface.bulkInsert('permission_groups', missingGroups, { transaction })
			}

			// 3. Vincular permisos a cada grupo modular y al Administrador del Sistema
			const existingLinks = await queryInterface.sequelize.query(
				'SELECT permission_group_id, permission_id FROM asignacion_permiso_grupo',
				{ type: Sequelize.QueryTypes.SELECT, transaction }
			)
			const linkSet = new Set(existingLinks.map(l => `${l.permission_group_id}::${l.permission_id}`))

			const linksToInsert = []
			const queueLink = (groupName, permName) => {
				const gid = groupIdByName.get(groupName)
				const pid = permIdByName.get(permName)
				if (!gid || !pid) return
				const key = `${gid}::${pid}`
				if (!linkSet.has(key)) {
					linkSet.add(key)
					linksToInsert.push({
						permission_group_id: gid,
						permission_id: pid,
						created_at: now,
						updated_at: now
					})
				}
			}

			for (const group of MODULAR_GROUPS) {
				for (const permName of group.permissions) {
					queueLink(group.name, permName)
				}
			}
			if (groupIdByName.has('Administrador del Sistema')) {
				for (const perm of PERMISSIONS_TO_SEED) {
					queueLink('Administrador del Sistema', perm.name)
				}
			}

			if (linksToInsert.length > 0) {
				await queryInterface.bulkInsert('asignacion_permiso_grupo', linksToInsert, { transaction })
			}

			// 4. Crear política base "Portal Empleados" (role_id = 8) si existe el rol Portal
			const portalRoleRows = await queryInterface.sequelize.query(
				'SELECT id FROM role WHERE id = :roleId LIMIT 1',
				{
					replacements: { roleId: PORTAL_ROLE_ID },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			if (portalRoleRows.length > 0) {
				const existingPolicies = await queryInterface.sequelize.query(
					'SELECT id FROM access_policies WHERE name = :name LIMIT 1',
					{
						replacements: { name: 'Portal Empleados' },
						type: Sequelize.QueryTypes.SELECT,
						transaction
					}
				)
				let portalPolicyId = existingPolicies[0]?.id ?? null
				if (!portalPolicyId) {
					portalPolicyId = crypto.randomUUID()
					await queryInterface.bulkInsert(
						'access_policies',
						[
							{
								id: portalPolicyId,
								name: 'Portal Empleados',
								role_id: PORTAL_ROLE_ID,
								cargo_id: null,
								unidad_id: null,
								priority: 1,
								allowed_category_ids: null,
								version: 0,
								created_at: now,
								updated_at: now
							}
						],
						{ transaction }
					)
				}

				const portalGroupId = groupIdByName.get('Portal de Tickets')
				if (portalGroupId) {
					const existingPolicyLink = await queryInterface.sequelize.query(
						`SELECT 1 FROM access_policy_group
						 WHERE access_policy_id = :policyId AND permission_group_id = :groupId LIMIT 1`,
						{
							replacements: { policyId: portalPolicyId, groupId: portalGroupId },
							type: Sequelize.QueryTypes.SELECT,
							transaction
						}
					)
					if (existingPolicyLink.length === 0) {
						await queryInterface.bulkInsert(
							'access_policy_group',
							[
								{
									access_policy_id: portalPolicyId,
									permission_group_id: portalGroupId,
									created_at: now,
									updated_at: now
								}
							],
							{ transaction }
						)
					}
				}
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
			const permNames = PERMISSIONS_TO_SEED.map(p => p.name)
			const groupNames = MODULAR_GROUPS.map(g => g.name)

			const permRows = await queryInterface.sequelize.query('SELECT id FROM permissions WHERE name IN (:names)', {
				replacements: { names: permNames },
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const permIds = permRows.map(r => r.id)

			const policyRows = await queryInterface.sequelize.query(
				'SELECT id FROM access_policies WHERE name = :name',
				{
					replacements: { name: 'Portal Empleados' },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			if (policyRows.length > 0) {
				const policyIds = policyRows.map(p => p.id)
				await queryInterface.bulkDelete(
					'access_policy_group',
					{ access_policy_id: { [Sequelize.Op.in]: policyIds } },
					{ transaction }
				)
				await queryInterface.bulkDelete(
					'access_policies',
					{ id: { [Sequelize.Op.in]: policyIds } },
					{ transaction }
				)
			}

			if (permIds.length > 0) {
				await queryInterface.bulkDelete(
					'asignacion_permiso_grupo',
					{ permission_id: { [Sequelize.Op.in]: permIds } },
					{ transaction }
				)
			}

			await queryInterface.bulkDelete(
				'permission_groups',
				{ name: { [Sequelize.Op.in]: groupNames } },
				{ transaction }
			)

			await queryInterface.bulkDelete('permissions', { name: { [Sequelize.Op.in]: permNames } }, { transaction })

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

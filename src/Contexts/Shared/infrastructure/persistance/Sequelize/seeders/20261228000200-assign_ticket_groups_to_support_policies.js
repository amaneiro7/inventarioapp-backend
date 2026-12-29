'use strict'

const crypto = require('node:crypto')

const NEW_PERMISSION = {
	name: 'tickets:create-for-own-unit',
	description:
		'Permite registrar tickets cuya unidad resolutora destino coincide con la unidad del creador cuando la plantilla lo habilita.'
}

const NEW_PERMISSION_GROUPS = ['Administrador del Sistema', 'Coordinador de Tickets', 'Helpdesk Nivel 1']

const SUPERVISOR_GROUP = {
	name: 'Supervisor de Tickets',
	description: 'Permite consultar colas, detalle de casos y métricas gerenciales de tickets sin modificar casos.',
	permissions: ['ticket-catalog:read-list', 'tickets:read-list', 'tickets:read', 'tickets:read-dashboard']
}

const SUPPORT_POLICY_GROUPS = [
	{
		policyName: 'Soporte TI Occidente',
		groups: ['Portal de Tickets', 'Agente de Tickets']
	},
	{
		policyName: 'Soporte TI Caracas',
		groups: ['Portal de Tickets', 'Agente de Tickets']
	},
	{
		policyName: 'Soporte TI Occidente Manager',
		groups: [
			'Portal de Tickets',
			'Agente de Tickets',
			'Coordinador de Tickets',
			'Líder de Catálogo de Tickets',
			'Creador Corporativo de Tickets'
		]
	},
	{
		policyName: 'Soporte Tecnico Gerencial',
		groups: ['Portal de Tickets', 'Coordinador de Tickets', 'Líder de Catálogo de Tickets']
	},
	{
		policyName: 'Soporte Tecnico VP',
		groups: ['Portal de Tickets', 'Supervisor de Tickets']
	}
]

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const now = new Date()

			// 1. Insertar permiso tickets:create-for-own-unit si no existe
			const existingPermRows = await queryInterface.sequelize.query('SELECT id, name FROM permissions', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const permIdByName = new Map(existingPermRows.map(row => [row.name, row.id]))

			if (!permIdByName.has(NEW_PERMISSION.name)) {
				const permId = crypto.randomUUID()
				permIdByName.set(NEW_PERMISSION.name, permId)
				await queryInterface.bulkInsert(
					'permissions',
					[
						{
							id: permId,
							name: NEW_PERMISSION.name,
							description: NEW_PERMISSION.description,
							created_at: now,
							updated_at: now
						}
					],
					{ transaction }
				)
			}

			// 2. Crear grupo Supervisor de Tickets si no existe
			const existingGroupRows = await queryInterface.sequelize.query('SELECT id, name FROM permission_groups', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const groupIdByName = new Map(existingGroupRows.map(row => [row.name, row.id]))

			if (!groupIdByName.has(SUPERVISOR_GROUP.name)) {
				const groupId = crypto.randomUUID()
				groupIdByName.set(SUPERVISOR_GROUP.name, groupId)
				await queryInterface.bulkInsert(
					'permission_groups',
					[
						{
							id: groupId,
							name: SUPERVISOR_GROUP.name,
							description: SUPERVISOR_GROUP.description,
							version: 0,
							created_at: now,
							updated_at: now
						}
					],
					{ transaction }
				)
			}

			// 3. Vincular permisos a grupos (tickets:create-for-own-unit + Supervisor de Tickets)
			const existingPermLinks = await queryInterface.sequelize.query(
				'SELECT permission_group_id, permission_id FROM asignacion_permiso_grupo',
				{ type: Sequelize.QueryTypes.SELECT, transaction }
			)
			const permLinkSet = new Set(existingPermLinks.map(l => `${l.permission_group_id}::${l.permission_id}`))

			const permLinksToInsert = []
			const queuePermLink = (groupName, permName) => {
				const gid = groupIdByName.get(groupName)
				const pid = permIdByName.get(permName)
				if (!gid || !pid) return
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

			for (const groupName of NEW_PERMISSION_GROUPS) {
				queuePermLink(groupName, NEW_PERMISSION.name)
			}
			for (const permName of SUPERVISOR_GROUP.permissions) {
				queuePermLink(SUPERVISOR_GROUP.name, permName)
			}

			if (permLinksToInsert.length > 0) {
				await queryInterface.bulkInsert('asignacion_permiso_grupo', permLinksToInsert, { transaction })
			}

			// 4. Vincular grupos modulares a las políticas de soporte existentes
			const policyNames = SUPPORT_POLICY_GROUPS.map(entry => entry.policyName)
			const policyRows = await queryInterface.sequelize.query(
				'SELECT id, name FROM access_policies WHERE name IN (:names)',
				{
					replacements: { names: policyNames },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const policyIdByName = new Map(policyRows.map(row => [row.name, row.id]))

			const existingPolicyLinks = await queryInterface.sequelize.query(
				'SELECT access_policy_id, permission_group_id FROM access_policy_group',
				{ type: Sequelize.QueryTypes.SELECT, transaction }
			)
			const policyLinkSet = new Set(
				existingPolicyLinks.map(l => `${l.access_policy_id}::${l.permission_group_id}`)
			)

			const policyLinksToInsert = []
			for (const entry of SUPPORT_POLICY_GROUPS) {
				const policyId = policyIdByName.get(entry.policyName)
				if (!policyId) continue
				for (const groupName of entry.groups) {
					const groupId = groupIdByName.get(groupName)
					if (!groupId) continue
					const key = `${policyId}::${groupId}`
					if (!policyLinkSet.has(key)) {
						policyLinkSet.add(key)
						policyLinksToInsert.push({
							access_policy_id: policyId,
							permission_group_id: groupId,
							created_at: now,
							updated_at: now
						})
					}
				}
			}

			if (policyLinksToInsert.length > 0) {
				await queryInterface.bulkInsert('access_policy_group', policyLinksToInsert, { transaction })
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
			// 1. Revertir enlaces de políticas de soporte creados por este seeder
			const policyRows = await queryInterface.sequelize.query(
				'SELECT id, name FROM access_policies WHERE name IN (:names)',
				{
					replacements: { names: SUPPORT_POLICY_GROUPS.map(e => e.policyName) },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const policyIdByName = new Map(policyRows.map(r => [r.name, r.id]))

			const allGroupNames = [...new Set(SUPPORT_POLICY_GROUPS.flatMap(e => e.groups))]
			const groupRows = await queryInterface.sequelize.query(
				'SELECT id, name FROM permission_groups WHERE name IN (:names)',
				{
					replacements: { names: allGroupNames },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const groupIdByName = new Map(groupRows.map(r => [r.name, r.id]))

			for (const entry of SUPPORT_POLICY_GROUPS) {
				const policyId = policyIdByName.get(entry.policyName)
				if (!policyId) continue
				const groupIds = entry.groups.map(name => groupIdByName.get(name)).filter(Boolean)
				if (groupIds.length > 0) {
					await queryInterface.bulkDelete(
						'access_policy_group',
						{
							access_policy_id: policyId,
							permission_group_id: { [Sequelize.Op.in]: groupIds }
						},
						{ transaction }
					)
				}
			}

			// 2. Eliminar grupo Supervisor de Tickets y sus vínculos
			const supervisorId = groupIdByName.get(SUPERVISOR_GROUP.name)
			if (supervisorId) {
				await queryInterface.bulkDelete(
					'asignacion_permiso_grupo',
					{ permission_group_id: supervisorId },
					{ transaction }
				)
				await queryInterface.bulkDelete('permission_groups', { id: supervisorId }, { transaction })
			}

			// 3. Eliminar permiso tickets:create-for-own-unit y sus vínculos
			const permRows = await queryInterface.sequelize.query(
				'SELECT id FROM permissions WHERE name = :name LIMIT 1',
				{
					replacements: { name: NEW_PERMISSION.name },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			if (permRows.length > 0) {
				const permId = permRows[0].id
				await queryInterface.bulkDelete('asignacion_permiso_grupo', { permission_id: permId }, { transaction })
				await queryInterface.bulkDelete('permissions', { id: permId }, { transaction })
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

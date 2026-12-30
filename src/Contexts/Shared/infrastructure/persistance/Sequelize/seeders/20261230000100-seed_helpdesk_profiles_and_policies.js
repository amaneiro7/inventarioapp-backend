'use strict'

const crypto = require('node:crypto')

const EXTRA_GROUPS = [
	{
		name: 'Aprobador de Tickets',
		description: 'Permite consultar y aprobar o rechazar solicitudes de tickets que requieren autorización.',
		permissions: [
			'ticket-catalog:read-portal',
			'tickets:read-own',
			'tickets:read-list',
			'tickets:read',
			'tickets:approve'
		]
	}
]

const HELPDESK_PROFILE_POLICIES = [
	{
		name: 'Perfil Mesa de Ayuda - Seguridad Corporativa',
		priority: 10,
		groups: ['Portal de Tickets', 'Creador Corporativo de Tickets']
	},
	{
		name: 'Perfil Mesa de Ayuda - Soporte Resolutor',
		priority: 20,
		groups: ['Portal de Tickets', 'Agente de Tickets']
	},
	{
		name: 'Perfil Mesa de Ayuda - Helpdesk Nivel 1',
		priority: 30,
		groups: ['Portal de Tickets', 'Helpdesk Nivel 1']
	},
	{
		name: 'Perfil Mesa de Ayuda - Helpdesk Nivel 1 (Con Plantillas)',
		priority: 35,
		groups: ['Portal de Tickets', 'Helpdesk Nivel 1', 'Líder de Catálogo de Tickets']
	},
	{
		name: 'Perfil Mesa de Ayuda - Supervisor / Dashboard',
		priority: 40,
		groups: ['Portal de Tickets', 'Supervisor de Tickets']
	},
	{
		name: 'Perfil Mesa de Ayuda - Aprobador de Área',
		priority: 45,
		groups: ['Portal de Tickets', 'Aprobador de Tickets']
	},
	{
		name: 'Perfil Mesa de Ayuda - Coordinador',
		priority: 50,
		groups: ['Portal de Tickets', 'Agente de Tickets', 'Coordinador de Tickets', 'Líder de Catálogo de Tickets']
	}
]

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const now = new Date()

			// 1. Cargar permisos existentes
			const permRows = await queryInterface.sequelize.query('SELECT id, name FROM permissions', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const permIdByName = new Map(permRows.map(row => [row.name, row.id]))

			// 2. Cargar grupos existentes y crear los grupos adicionales si faltan
			const groupRows = await queryInterface.sequelize.query('SELECT id, name FROM permission_groups', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const groupIdByName = new Map(groupRows.map(row => [row.name, row.id]))

			for (const group of EXTRA_GROUPS) {
				if (!groupIdByName.has(group.name)) {
					const groupId = crypto.randomUUID()
					groupIdByName.set(group.name, groupId)
					await queryInterface.bulkInsert(
						'permission_groups',
						[
							{
								id: groupId,
								name: group.name,
								description: group.description,
								version: 0,
								created_at: now,
								updated_at: now
							}
						],
						{ transaction }
					)
				}
			}

			// 3. Vincular permisos a los grupos adicionales
			const existingPermLinks = await queryInterface.sequelize.query(
				'SELECT permission_group_id, permission_id FROM asignacion_permiso_grupo',
				{ type: Sequelize.QueryTypes.SELECT, transaction }
			)
			const permLinkSet = new Set(existingPermLinks.map(l => `${l.permission_group_id}::${l.permission_id}`))
			const permLinksToInsert = []

			for (const group of EXTRA_GROUPS) {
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

			// 4. Crear políticas plantilla para cada perfil de Mesa de Ayuda (si no existen por nombre)
			const existingPolicies = await queryInterface.sequelize.query('SELECT id, name FROM access_policies', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const policyIdByName = new Map(existingPolicies.map(p => [p.name, p.id]))

			const existingPolicyLinks = await queryInterface.sequelize.query(
				'SELECT access_policy_id, permission_group_id FROM access_policy_group',
				{ type: Sequelize.QueryTypes.SELECT, transaction }
			)
			const policyLinkSet = new Set(
				existingPolicyLinks.map(l => `${l.access_policy_id}::${l.permission_group_id}`)
			)
			const policyLinksToInsert = []

			for (const profile of HELPDESK_PROFILE_POLICIES) {
				let policyId = policyIdByName.get(profile.name)
				if (!policyId) {
					policyId = crypto.randomUUID()
					policyIdByName.set(profile.name, policyId)
					await queryInterface.bulkInsert(
						'access_policies',
						[
							{
								id: policyId,
								name: profile.name,
								role_id: null,
								cargo_id: null,
								unidad_id: null,
								priority: profile.priority,
								allowed_category_ids: null,
								version: 0,
								created_at: now,
								updated_at: now
							}
						],
						{ transaction }
					)
				}

				for (const groupName of profile.groups) {
					const gid = groupIdByName.get(groupName)
					if (!gid) continue
					const key = `${policyId}::${gid}`
					if (!policyLinkSet.has(key)) {
						policyLinkSet.add(key)
						policyLinksToInsert.push({
							access_policy_id: policyId,
							permission_group_id: gid,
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
			const policyNames = HELPDESK_PROFILE_POLICIES.map(p => p.name)
			const policyRows = await queryInterface.sequelize.query(
				'SELECT id FROM access_policies WHERE name IN (:names)',
				{
					replacements: { names: policyNames },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const policyIds = policyRows.map(r => r.id)
			if (policyIds.length > 0) {
				await queryInterface.bulkDelete('access_policy_group', { access_policy_id: policyIds }, { transaction })
				await queryInterface.bulkDelete('access_policies', { id: policyIds }, { transaction })
			}

			const extraGroupNames = EXTRA_GROUPS.map(g => g.name)
			const groupRows = await queryInterface.sequelize.query(
				'SELECT id FROM permission_groups WHERE name IN (:names)',
				{
					replacements: { names: extraGroupNames },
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
				await queryInterface.bulkDelete('permission_groups', { id: groupIds }, { transaction })
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

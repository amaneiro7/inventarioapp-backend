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

const HELPDESK_PROFILE_POLICY_NAMES = [
	'Perfil Mesa de Ayuda - Seguridad Corporativa',
	'Perfil Mesa de Ayuda - Soporte Resolutor',
	'Perfil Mesa de Ayuda - Helpdesk Nivel 1',
	'Perfil Mesa de Ayuda - Helpdesk Nivel 1 (Con Plantillas)',
	'Perfil Mesa de Ayuda - Supervisor / Dashboard',
	'Perfil Mesa de Ayuda - Aprobador de Área',
	'Perfil Mesa de Ayuda - Coordinador'
]

/**
 * Elimina de forma idempotente únicamente las políticas plantilla que quedaron
 * sin alcance (role_id, cargo_id y unidad_id todos en NULL), evitando que actúen
 * como comodín global y otorguen permisos a todos los usuarios.
 */
async function deleteUnscopedHelpdeskTemplatePolicies(queryInterface, Sequelize, transaction) {
	const policyRows = await queryInterface.sequelize.query(
		`SELECT id FROM access_policies
		 WHERE name IN (:names)
		   AND role_id IS NULL
		   AND cargo_id IS NULL
		   AND unidad_id IS NULL`,
		{
			replacements: { names: HELPDESK_PROFILE_POLICY_NAMES },
			type: Sequelize.QueryTypes.SELECT,
			transaction
		}
	)
	const policyIds = policyRows.map(r => r.id)
	if (policyIds.length > 0) {
		await queryInterface.bulkDelete('access_policy_group', { access_policy_id: policyIds }, { transaction })
		await queryInterface.bulkDelete('access_policies', { id: policyIds }, { transaction })
	}
}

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

			// 4. Limpiar copias comodín (role_id/cargo_id/unidad_id todos en NULL) si se ejecutó una versión previa.
			//    No se insertan access_policies globales: las políticas se asignan desde la UI al rol/cargo/unidad real.
			await deleteUnscopedHelpdeskTemplatePolicies(queryInterface, Sequelize, transaction)

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	},

	async down(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await deleteUnscopedHelpdeskTemplatePolicies(queryInterface, Sequelize, transaction)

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

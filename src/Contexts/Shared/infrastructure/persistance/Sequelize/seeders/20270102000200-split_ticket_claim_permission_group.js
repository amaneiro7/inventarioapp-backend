'use strict'

const crypto = require('node:crypto')

const AGENT_GROUP_NAME = 'Agente de Tickets'
const OPTIONAL_CLAIM_GROUP_NAME = 'Auto-asignación de Tickets'
const CLAIM_PERMISSION_NAME = 'tickets:claim'

const AGENT_UPDATED_DESCRIPTION =
	'Permite ver la bandeja completa de su unidad, actualizar, redirigir, comentar notas internas y resolver tickets asignados (sin auto-asignación).'
const AGENT_ORIGINAL_DESCRIPTION =
	'Permite atender, tomar, actualizar, redirigir y resolver tickets de la unidad resolutora.'
const OPTIONAL_CLAIM_DESCRIPTION =
	'Permite a técnicos autorizados tomar (auto-asignarse) tickets abiertos de la bandeja de su unidad, sujeto a allowSelfClaim de cada plantilla.'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const now = new Date()

			// 1. Asegurar permiso tickets:claim
			const permRows = await queryInterface.sequelize.query(
				'SELECT id FROM permissions WHERE name = :name LIMIT 1',
				{
					replacements: { name: CLAIM_PERMISSION_NAME },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)

			let claimPermissionId = permRows[0]?.id
			if (!claimPermissionId) {
				claimPermissionId = crypto.randomUUID()
				await queryInterface.bulkInsert(
					'permissions',
					[
						{
							id: claimPermissionId,
							name: CLAIM_PERMISSION_NAME,
							description: 'Permite tomar (auto-asignarse) tickets abiertos de su unidad resolutora.',
							created_at: now,
							updated_at: now
						}
					],
					{ transaction }
				)
			}

			// 2. Retirar tickets:claim del grupo Agente de Tickets y actualizar descripción
			const agentGroupRows = await queryInterface.sequelize.query(
				'SELECT id FROM permission_groups WHERE name = :name LIMIT 1',
				{
					replacements: { name: AGENT_GROUP_NAME },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const agentGroupId = agentGroupRows[0]?.id
			if (agentGroupId) {
				await queryInterface.bulkDelete(
					'asignacion_permiso_grupo',
					{
						permission_group_id: agentGroupId,
						permission_id: claimPermissionId
					},
					{ transaction }
				)
				await queryInterface.bulkUpdate(
					'permission_groups',
					{
						description: AGENT_UPDATED_DESCRIPTION,
						updated_at: now
					},
					{ id: agentGroupId },
					{ transaction }
				)
			}

			// 3. Crear grupo opcional Auto-asignación de Tickets si no existe
			const optionalGroupRows = await queryInterface.sequelize.query(
				'SELECT id FROM permission_groups WHERE name = :name LIMIT 1',
				{
					replacements: { name: OPTIONAL_CLAIM_GROUP_NAME },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			let optionalGroupId = optionalGroupRows[0]?.id
			if (!optionalGroupId) {
				optionalGroupId = crypto.randomUUID()
				await queryInterface.bulkInsert(
					'permission_groups',
					[
						{
							id: optionalGroupId,
							name: OPTIONAL_CLAIM_GROUP_NAME,
							description: OPTIONAL_CLAIM_DESCRIPTION,
							version: 0,
							created_at: now,
							updated_at: now
						}
					],
					{ transaction }
				)
			}

			// 4. Vincular tickets:claim al grupo opcional si aún no existe el vínculo
			const existingLink = await queryInterface.sequelize.query(
				`SELECT 1 FROM asignacion_permiso_grupo
				 WHERE permission_group_id = :groupId AND permission_id = :permId
				 LIMIT 1`,
				{
					replacements: { groupId: optionalGroupId, permId: claimPermissionId },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			if (existingLink.length === 0) {
				await queryInterface.bulkInsert(
					'asignacion_permiso_grupo',
					[
						{
							permission_group_id: optionalGroupId,
							permission_id: claimPermissionId,
							created_at: now,
							updated_at: now
						}
					],
					{ transaction }
				)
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
			const now = new Date()

			const permRows = await queryInterface.sequelize.query(
				'SELECT id FROM permissions WHERE name = :name LIMIT 1',
				{
					replacements: { name: CLAIM_PERMISSION_NAME },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const claimPermissionId = permRows[0]?.id

			// 1. Restaurar tickets:claim y descripción original en Agente de Tickets
			const agentGroupRows = await queryInterface.sequelize.query(
				'SELECT id FROM permission_groups WHERE name = :name LIMIT 1',
				{
					replacements: { name: AGENT_GROUP_NAME },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const agentGroupId = agentGroupRows[0]?.id
			if (agentGroupId) {
				if (claimPermissionId) {
					const existingAgentLink = await queryInterface.sequelize.query(
						`SELECT 1 FROM asignacion_permiso_grupo
						 WHERE permission_group_id = :groupId AND permission_id = :permId
						 LIMIT 1`,
						{
							replacements: { groupId: agentGroupId, permId: claimPermissionId },
							type: Sequelize.QueryTypes.SELECT,
							transaction
						}
					)
					if (existingAgentLink.length === 0) {
						await queryInterface.bulkInsert(
							'asignacion_permiso_grupo',
							[
								{
									permission_group_id: agentGroupId,
									permission_id: claimPermissionId,
									created_at: now,
									updated_at: now
								}
							],
							{ transaction }
						)
					}
				}
				await queryInterface.bulkUpdate(
					'permission_groups',
					{
						description: AGENT_ORIGINAL_DESCRIPTION,
						updated_at: now
					},
					{ id: agentGroupId },
					{ transaction }
				)
			}

			// 2. Eliminar vínculos y grupo opcional Auto-asignación de Tickets
			const optionalGroupRows = await queryInterface.sequelize.query(
				'SELECT id FROM permission_groups WHERE name = :name LIMIT 1',
				{
					replacements: { name: OPTIONAL_CLAIM_GROUP_NAME },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const optionalGroupId = optionalGroupRows[0]?.id
			if (optionalGroupId) {
				await queryInterface.bulkDelete(
					'access_policy_group',
					{ permission_group_id: optionalGroupId },
					{ transaction }
				)
				await queryInterface.bulkDelete(
					'asignacion_permiso_grupo',
					{ permission_group_id: optionalGroupId },
					{ transaction }
				)
				await queryInterface.bulkDelete('permission_groups', { id: optionalGroupId }, { transaction })
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

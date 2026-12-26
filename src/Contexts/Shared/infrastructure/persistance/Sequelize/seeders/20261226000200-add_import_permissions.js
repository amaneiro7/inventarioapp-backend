'use strict'

const crypto = require('node:crypto')

/** @type {import('sequelize-cli').Migration} */
const permissionsToSeed = [
	{
		name: 'imports:preview',
		description: 'Permite cargar un archivo Excel de equipos y generar vista previa (dry-run) de importación.'
	},
	{
		name: 'imports:apply',
		description: 'Permite ejecutar la importación y sincronización masiva de equipos previamente validada.'
	},
	{
		name: 'imports:read-aliases',
		description: 'Permite consultar el diccionario de alias de importación masiva.'
	},
	{
		name: 'imports:manage-aliases',
		description: 'Permite crear, actualizar y eliminar alias de importación masiva.'
	}
]

const targetGroupNames = ['Administrador del Sistema', 'Gestor de Inventario']

module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const existingRows = await queryInterface.sequelize.query('SELECT id, name FROM permissions', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const permissionIdByName = new Map(existingRows.map(row => [row.name, row.id]))

			const now = new Date()
			const missing = []
			for (const permission of permissionsToSeed) {
				if (!permissionIdByName.has(permission.name)) {
					const id = crypto.randomUUID()
					permissionIdByName.set(permission.name, id)
					missing.push({
						id,
						name: permission.name,
						description: permission.description,
						created_at: now,
						updated_at: now
					})
				}
			}

			if (missing.length > 0) {
				await queryInterface.bulkInsert('permissions', missing, { transaction })
			}

			const groups = await queryInterface.sequelize.query(
				'SELECT id, name FROM permission_groups WHERE name IN (:names)',
				{
					replacements: { names: targetGroupNames },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)

			if (groups.length > 0) {
				const groupIds = groups.map(g => g.id)
				const permissionIds = permissionsToSeed.map(p => permissionIdByName.get(p.name)).filter(Boolean)

				const existingLinks = await queryInterface.sequelize.query(
					`SELECT permission_group_id, permission_id
					 FROM asignacion_permiso_grupo
					 WHERE permission_group_id IN (:groupIds)
					   AND permission_id IN (:permissionIds)`,
					{
						replacements: { groupIds, permissionIds },
						type: Sequelize.QueryTypes.SELECT,
						transaction
					}
				)
				const linkSet = new Set(existingLinks.map(l => `${l.permission_group_id}:${l.permission_id}`))

				const linksToInsert = []
				for (const group of groups) {
					for (const permissionId of permissionIds) {
						const key = `${group.id}:${permissionId}`
						if (!linkSet.has(key)) {
							linksToInsert.push({
								permission_group_id: group.id,
								permission_id: permissionId,
								created_at: now,
								updated_at: now
							})
						}
					}
				}

				if (linksToInsert.length > 0) {
					await queryInterface.bulkInsert('asignacion_permiso_grupo', linksToInsert, { transaction })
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
			const permNames = permissionsToSeed.map(p => p.name)
			const permRows = await queryInterface.sequelize.query('SELECT id FROM permissions WHERE name IN (:names)', {
				replacements: { names: permNames },
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const permIds = permRows.map(r => r.id)

			if (permIds.length > 0) {
				await queryInterface.bulkDelete(
					'asignacion_permiso_grupo',
					{
						permission_id: { [Sequelize.Op.in]: permIds }
					},
					{ transaction }
				)
			}

			await queryInterface.bulkDelete(
				'permissions',
				{
					name: { [Sequelize.Op.in]: permNames }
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

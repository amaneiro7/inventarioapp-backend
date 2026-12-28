'use strict'

const crypto = require('node:crypto')

/** @type {import('sequelize-cli').Migration} */
const permissionsToSeed = [
	{
		name: 'todos:manage-cross-unit',
		description:
			'Permite crear, asignar y gestionar tareas o lotes To-Do hacia unidades fuera de la estructura jerárquica directa.'
	}
]

module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const existingRows = await queryInterface.sequelize.query('SELECT name FROM permissions', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const existingNames = new Set(existingRows.map(row => row.name))

			const now = new Date()
			const missing = permissionsToSeed
				.filter(permission => !existingNames.has(permission.name))
				.map(permission => ({
					id: crypto.randomUUID(),
					name: permission.name,
					description: permission.description,
					created_at: now,
					updated_at: now
				}))

			if (missing.length > 0) {
				await queryInterface.bulkInsert('permissions', missing, { transaction })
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
				'permissions',
				{
					name: { [Sequelize.Op.in]: permissionsToSeed.map(p => p.name) }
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

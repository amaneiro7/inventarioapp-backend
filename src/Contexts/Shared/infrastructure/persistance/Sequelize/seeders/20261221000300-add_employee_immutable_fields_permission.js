'use strict'

const crypto = require('node:crypto')

const permissionsToSeed = [
	{
		name: 'employees:edit-immutable-fields',
		description:
			'Permite modificar campos críticos de empleados (código de empleado, cédula, nacionalidad y nombre de usuario).'
	}
]

/** @type {import('sequelize-cli').Migration} */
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
		await queryInterface.bulkDelete('permissions', {
			name: { [Sequelize.Op.in]: permissionsToSeed.map(p => p.name) }
		})
	}
}

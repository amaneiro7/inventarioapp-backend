'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const tables = ['employees', 'locations', 'access_policies']
			for (const table of tables) {
				await queryInterface.addColumn(
					table,
					'version',
					{
						type: Sequelize.INTEGER,
						allowNull: false,
						defaultValue: 0
					},
					{ transaction }
				)
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	},

	async down(queryInterface) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const tables = ['access_policies', 'locations', 'employees']
			for (const table of tables) {
				await queryInterface.removeColumn(table, 'version', { transaction })
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

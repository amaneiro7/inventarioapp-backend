'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.addColumn(
				'devices',
				'version',
				{
					type: Sequelize.INTEGER,
					allowNull: false,
					defaultValue: 0
				},
				{ transaction }
			)

			await queryInterface.addColumn(
				'access_policies',
				'allowed_category_ids',
				{
					type: Sequelize.JSONB,
					allowNull: true,
					defaultValue: null
				},
				{ transaction }
			)

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	},

	async down(queryInterface) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.removeColumn('access_policies', 'allowed_category_ids', { transaction })
			await queryInterface.removeColumn('devices', 'version', { transaction })
			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

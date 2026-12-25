'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const tables = ['unidades', 'cargos', 'permission_groups']
			for (const table of tables) {
				const tableDesc = await queryInterface.describeTable(table)
				if (!tableDesc.version) {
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
			const tables = ['permission_groups', 'cargos', 'unidades']
			for (const table of tables) {
				const tableDesc = await queryInterface.describeTable(table)
				if (tableDesc.version) {
					await queryInterface.removeColumn(table, 'version', { transaction })
				}
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

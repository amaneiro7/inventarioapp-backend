'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const templateCols = await queryInterface.describeTable('ticket_templates', { transaction })
			if (!templateCols.allow_self_claim) {
				await queryInterface.addColumn(
					'ticket_templates',
					'allow_self_claim',
					{
						type: Sequelize.BOOLEAN,
						allowNull: false,
						defaultValue: true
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
			const templateCols = await queryInterface.describeTable('ticket_templates', { transaction })
			if (templateCols.allow_self_claim) {
				await queryInterface.removeColumn('ticket_templates', 'allow_self_claim', { transaction })
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

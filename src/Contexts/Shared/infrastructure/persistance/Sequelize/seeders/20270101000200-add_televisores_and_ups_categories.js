'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface) {
		await queryInterface.sequelize.transaction(async transaction => {
			await queryInterface.sequelize.query(
				`INSERT INTO main_categories (id, name)
				 VALUES (:id, :name)
				 ON CONFLICT (id) DO NOTHING`,
				{
					replacements: { id: '6', name: 'Energía y Respaldo' },
					transaction
				}
			)

			const categories = [
				{ id: '26', name: 'Televisores', main_category_id: '2' },
				{ id: '27', name: 'UPS', main_category_id: '6' }
			]

			for (const category of categories) {
				await queryInterface.sequelize.query(
					`INSERT INTO categories (id, name, main_category_id)
					 VALUES (:id, :name, :main_category_id)
					 ON CONFLICT (id) DO NOTHING`,
					{
						replacements: category,
						transaction
					}
				)
			}
		})
	},

	async down(queryInterface) {
		await queryInterface.sequelize.transaction(async transaction => {
			await queryInterface.sequelize.query(`DELETE FROM categories WHERE id IN ('26', '27')`, { transaction })
			await queryInterface.sequelize.query(`DELETE FROM main_categories WHERE id = '6'`, { transaction })
		})
	}
}

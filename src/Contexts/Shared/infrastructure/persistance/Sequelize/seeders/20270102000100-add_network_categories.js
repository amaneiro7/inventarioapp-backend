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
					replacements: { id: '7', name: 'Redes y Telecomunicaciones' },
					transaction
				}
			)

			const categories = [
				{ id: '28', name: 'Switches', main_category_id: '7' },
				{ id: '29', name: 'Routers', main_category_id: '7' },
				{ id: '30', name: 'Access Points', main_category_id: '7' },
				{ id: '31', name: 'Teléfonos VoIP', main_category_id: '7' }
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
			await queryInterface.sequelize.query(`DELETE FROM categories WHERE id IN ('28', '29', '30', '31')`, {
				transaction
			})
			await queryInterface.sequelize.query(`DELETE FROM main_categories WHERE id = '7'`, { transaction })
		})
	}
}

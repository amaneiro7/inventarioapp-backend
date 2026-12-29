'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			// 1. ticket_categories.default_unidad_id
			const categoryCols = await queryInterface.describeTable('ticket_categories', { transaction })
			if (!categoryCols.default_unidad_id) {
				await queryInterface.addColumn(
					'ticket_categories',
					'default_unidad_id',
					{
						type: Sequelize.UUID,
						allowNull: true,
						references: { model: 'unidades', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
					},
					{ transaction }
				)
			}

			// 2. ticket_routing_rules.category_id + índice
			const ruleCols = await queryInterface.describeTable('ticket_routing_rules', { transaction })
			if (!ruleCols.category_id) {
				await queryInterface.addColumn(
					'ticket_routing_rules',
					'category_id',
					{
						type: Sequelize.UUID,
						allowNull: true,
						references: { model: 'ticket_categories', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'CASCADE'
					},
					{ transaction }
				)
				const indexes = await queryInterface.showIndex('ticket_routing_rules', { transaction })
				const hasCategoryIndex = indexes.some(idx => idx.name === 'idx_ticket_routing_rules_category')
				if (!hasCategoryIndex) {
					await queryInterface.addIndex('ticket_routing_rules', ['category_id', 'is_active'], {
						name: 'idx_ticket_routing_rules_category',
						transaction
					})
				}
			}

			// 3. ticket_templates.allow_self_unit_creation
			const templateCols = await queryInterface.describeTable('ticket_templates', { transaction })
			if (!templateCols.allow_self_unit_creation) {
				await queryInterface.addColumn(
					'ticket_templates',
					'allow_self_unit_creation',
					{
						type: Sequelize.BOOLEAN,
						allowNull: false,
						defaultValue: false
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
			if (templateCols.allow_self_unit_creation) {
				await queryInterface.removeColumn('ticket_templates', 'allow_self_unit_creation', { transaction })
			}

			const ruleCols = await queryInterface.describeTable('ticket_routing_rules', { transaction })
			if (ruleCols.category_id) {
				const indexes = await queryInterface.showIndex('ticket_routing_rules', { transaction })
				if (indexes.some(idx => idx.name === 'idx_ticket_routing_rules_category')) {
					await queryInterface.removeIndex('ticket_routing_rules', 'idx_ticket_routing_rules_category', {
						transaction
					})
				}
				await queryInterface.removeColumn('ticket_routing_rules', 'category_id', { transaction })
			}

			const categoryCols = await queryInterface.describeTable('ticket_categories', { transaction })
			if (categoryCols.default_unidad_id) {
				await queryInterface.removeColumn('ticket_categories', 'default_unidad_id', { transaction })
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

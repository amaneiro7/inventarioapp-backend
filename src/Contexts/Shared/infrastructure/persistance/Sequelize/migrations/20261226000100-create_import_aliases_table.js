'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const tables = await queryInterface.showAllTables({ transaction })
			const tableNames = tables.map(table => (typeof table === 'string' ? table : table.tableName))

			if (!tableNames.includes('import_aliases')) {
				await queryInterface.createTable(
					'import_aliases',
					{
						id: {
							type: Sequelize.UUID,
							primaryKey: true,
							allowNull: false
						},
						entity_type: {
							type: Sequelize.STRING(50),
							allowNull: false
						},
						source_value: {
							type: Sequelize.STRING(255),
							allowNull: false
						},
						normalized_source: {
							type: Sequelize.STRING(255),
							allowNull: false
						},
						target_id: {
							type: Sequelize.STRING(100),
							allowNull: false
						},
						created_by: {
							type: Sequelize.UUID,
							allowNull: true,
							references: {
								model: 'users',
								key: 'id'
							},
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						created_at: {
							type: Sequelize.DATE,
							allowNull: false
						},
						updated_at: {
							type: Sequelize.DATE,
							allowNull: false
						}
					},
					{ transaction }
				)

				await queryInterface.addIndex('import_aliases', ['entity_type', 'normalized_source'], {
					name: 'idx_import_aliases_entity_normalized',
					unique: true,
					transaction
				})

				await queryInterface.addIndex('import_aliases', ['entity_type'], {
					name: 'idx_import_aliases_entity_type',
					transaction
				})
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
			const tables = await queryInterface.showAllTables({ transaction })
			const tableNames = tables.map(table => (typeof table === 'string' ? table : table.tableName))

			if (tableNames.includes('import_aliases')) {
				await queryInterface.dropTable('import_aliases', { transaction })
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

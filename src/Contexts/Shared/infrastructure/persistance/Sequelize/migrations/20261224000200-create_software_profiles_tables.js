'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.createTable(
				'software_profiles',
				{
					id: {
						type: Sequelize.UUID,
						primaryKey: true,
						allowNull: false
					},
					name: {
						type: Sequelize.STRING(150),
						allowNull: false,
						unique: true
					},
					description: {
						type: Sequelize.TEXT,
						allowNull: true
					},
					is_base_default: {
						type: Sequelize.BOOLEAN,
						allowNull: false,
						defaultValue: false
					},
					is_active: {
						type: Sequelize.BOOLEAN,
						allowNull: false,
						defaultValue: true
					},
					version: {
						type: Sequelize.INTEGER,
						allowNull: false,
						defaultValue: 0
					},
					created_at: {
						type: Sequelize.DATE,
						allowNull: false,
						defaultValue: Sequelize.fn('NOW')
					},
					updated_at: {
						type: Sequelize.DATE,
						allowNull: false,
						defaultValue: Sequelize.fn('NOW')
					}
				},
				{ transaction }
			)

			await queryInterface.addIndex('software_profiles', ['is_base_default', 'is_active'], {
				name: 'idx_software_profiles_base_active',
				transaction
			})

			await queryInterface.createTable(
				'software_profile_items',
				{
					id: {
						type: Sequelize.UUID,
						primaryKey: true,
						allowNull: false
					},
					profile_id: {
						type: Sequelize.UUID,
						allowNull: false,
						references: { model: 'software_profiles', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'CASCADE'
					},
					software_id: {
						type: Sequelize.UUID,
						allowNull: false,
						references: { model: 'softwares', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'CASCADE'
					},
					default_license_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: { model: 'software_licenses', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
					},
					is_required: {
						type: Sequelize.BOOLEAN,
						allowNull: false,
						defaultValue: true
					},
					notes: {
						type: Sequelize.TEXT,
						allowNull: true
					},
					created_at: {
						type: Sequelize.DATE,
						allowNull: false,
						defaultValue: Sequelize.fn('NOW')
					},
					updated_at: {
						type: Sequelize.DATE,
						allowNull: false,
						defaultValue: Sequelize.fn('NOW')
					}
				},
				{ transaction }
			)

			await queryInterface.addIndex('software_profile_items', ['profile_id', 'software_id'], {
				unique: true,
				name: 'uq_software_profile_items_profile_software',
				transaction
			})

			await queryInterface.createTable(
				'software_profile_cargos',
				{
					profile_id: {
						type: Sequelize.UUID,
						allowNull: false,
						primaryKey: true,
						references: { model: 'software_profiles', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'CASCADE'
					},
					cargo_id: {
						type: Sequelize.UUID,
						allowNull: false,
						primaryKey: true,
						references: { model: 'cargos', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'CASCADE'
					},
					created_at: {
						type: Sequelize.DATE,
						allowNull: false,
						defaultValue: Sequelize.fn('NOW')
					},
					updated_at: {
						type: Sequelize.DATE,
						allowNull: false,
						defaultValue: Sequelize.fn('NOW')
					}
				},
				{ transaction }
			)

			await queryInterface.createTable(
				'software_profile_categories',
				{
					profile_id: {
						type: Sequelize.UUID,
						allowNull: false,
						primaryKey: true,
						references: { model: 'software_profiles', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'CASCADE'
					},
					category_id: {
						type: Sequelize.STRING,
						allowNull: false,
						primaryKey: true,
						references: { model: 'categories', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'CASCADE'
					},
					created_at: {
						type: Sequelize.DATE,
						allowNull: false,
						defaultValue: Sequelize.fn('NOW')
					},
					updated_at: {
						type: Sequelize.DATE,
						allowNull: false,
						defaultValue: Sequelize.fn('NOW')
					}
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
			await queryInterface.dropTable('software_profile_categories', { transaction })
			await queryInterface.dropTable('software_profile_cargos', { transaction })
			await queryInterface.dropTable('software_profile_items', { transaction })
			await queryInterface.dropTable('software_profiles', { transaction })
			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

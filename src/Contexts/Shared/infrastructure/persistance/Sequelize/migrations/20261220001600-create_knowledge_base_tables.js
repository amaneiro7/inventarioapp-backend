'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const createJoinTable = async ({ tableName, leftCol, leftTable, rightCol, rightTable, rightType }) => {
				await queryInterface.createTable(
					tableName,
					{
						[leftCol]: {
							type: Sequelize.UUID,
							allowNull: false,
							primaryKey: true,
							references: {
								model: leftTable,
								key: 'id'
							},
							onUpdate: 'CASCADE',
							onDelete: 'CASCADE'
						},
						[rightCol]: {
							type: rightType,
							allowNull: false,
							primaryKey: true,
							references: {
								model: rightTable,
								key: 'id'
							},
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
			}

			// --- MANUALS ---
			await queryInterface.createTable(
				'manuals',
				{
					id: {
						type: Sequelize.UUID,
						primaryKey: true,
						allowNull: false
					},
					title: {
						type: Sequelize.STRING(200),
						allowNull: false
					},
					slug: {
						type: Sequelize.STRING(220),
						allowNull: false,
						unique: true
					},
					summary: {
						type: Sequelize.TEXT,
						allowNull: true
					},
					manual_type: {
						type: Sequelize.STRING(40),
						allowNull: false
					},
					format: {
						type: Sequelize.STRING(40),
						allowNull: false
					},
					content: {
						type: Sequelize.TEXT,
						allowNull: true
					},
					file_path: {
						type: Sequelize.STRING(500),
						allowNull: true
					},
					original_file_name: {
						type: Sequelize.STRING(255),
						allowNull: true
					},
					file_size_bytes: {
						type: Sequelize.INTEGER,
						allowNull: true
					},
					mime_type: {
						type: Sequelize.STRING(100),
						allowNull: true
					},
					document_version: {
						type: Sequelize.STRING(20),
						allowNull: false,
						defaultValue: '1.0'
					},
					status: {
						type: Sequelize.STRING(40),
						allowNull: false,
						defaultValue: 'DRAFT'
					},
					author_user_id: {
						type: Sequelize.UUID,
						allowNull: false,
						references: {
							model: 'users',
							key: 'id'
						},
						onUpdate: 'CASCADE',
						onDelete: 'RESTRICT'
					},
					updated_by_user_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: {
							model: 'users',
							key: 'id'
						},
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
					},
					published_at: {
						type: Sequelize.DATE,
						allowNull: true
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

			await queryInterface.addIndex('manuals', ['status', 'manual_type'], {
				name: 'idx_manuals_status_type',
				transaction
			})
			await queryInterface.addIndex('manuals', ['author_user_id'], {
				name: 'idx_manuals_author',
				transaction
			})

			await createJoinTable({
				tableName: 'manual_categories',
				leftCol: 'manual_id',
				leftTable: 'manuals',
				rightCol: 'category_id',
				rightTable: 'categories',
				rightType: Sequelize.STRING
			})
			await createJoinTable({
				tableName: 'manual_models',
				leftCol: 'manual_id',
				leftTable: 'manuals',
				rightCol: 'model_series_id',
				rightTable: 'model_series',
				rightType: Sequelize.UUID
			})
			await createJoinTable({
				tableName: 'manual_software',
				leftCol: 'manual_id',
				leftTable: 'manuals',
				rightCol: 'software_id',
				rightTable: 'softwares',
				rightType: Sequelize.UUID
			})
			await createJoinTable({
				tableName: 'manual_os_families',
				leftCol: 'manual_id',
				leftTable: 'manuals',
				rightCol: 'operating_system_family_id',
				rightTable: 'operating_systems',
				rightType: Sequelize.STRING(50)
			})

			// --- KNOWN ERRORS ---
			await queryInterface.createTable(
				'known_errors',
				{
					id: {
						type: Sequelize.UUID,
						primaryKey: true,
						allowNull: false
					},
					code: {
						type: Sequelize.STRING(40),
						allowNull: false,
						unique: true
					},
					technical_code: {
						type: Sequelize.STRING(80),
						allowNull: true
					},
					title: {
						type: Sequelize.STRING(200),
						allowNull: false
					},
					symptoms: {
						type: Sequelize.TEXT,
						allowNull: false
					},
					root_cause: {
						type: Sequelize.TEXT,
						allowNull: true
					},
					resolution_steps: {
						type: Sequelize.TEXT,
						allowNull: false
					},
					workaround: {
						type: Sequelize.TEXT,
						allowNull: true
					},
					severity: {
						type: Sequelize.STRING(40),
						allowNull: false,
						defaultValue: 'MEDIUM'
					},
					status: {
						type: Sequelize.STRING(40),
						allowNull: false,
						defaultValue: 'DRAFT'
					},
					occurrence_count: {
						type: Sequelize.INTEGER,
						allowNull: false,
						defaultValue: 0
					},
					reported_by_user_id: {
						type: Sequelize.UUID,
						allowNull: false,
						references: {
							model: 'users',
							key: 'id'
						},
						onUpdate: 'CASCADE',
						onDelete: 'RESTRICT'
					},
					verified_by_user_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: {
							model: 'users',
							key: 'id'
						},
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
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

			await queryInterface.addIndex('known_errors', ['status', 'severity'], {
				name: 'idx_known_errors_status_severity',
				transaction
			})
			await queryInterface.addIndex('known_errors', ['technical_code'], {
				name: 'idx_known_errors_technical_code',
				transaction
			})

			await createJoinTable({
				tableName: 'known_error_categories',
				leftCol: 'known_error_id',
				leftTable: 'known_errors',
				rightCol: 'category_id',
				rightTable: 'categories',
				rightType: Sequelize.STRING
			})
			await createJoinTable({
				tableName: 'known_error_models',
				leftCol: 'known_error_id',
				leftTable: 'known_errors',
				rightCol: 'model_series_id',
				rightTable: 'model_series',
				rightType: Sequelize.UUID
			})
			await createJoinTable({
				tableName: 'known_error_software',
				leftCol: 'known_error_id',
				leftTable: 'known_errors',
				rightCol: 'software_id',
				rightTable: 'softwares',
				rightType: Sequelize.UUID
			})
			await createJoinTable({
				tableName: 'known_error_os_families',
				leftCol: 'known_error_id',
				leftTable: 'known_errors',
				rightCol: 'operating_system_family_id',
				rightTable: 'operating_systems',
				rightType: Sequelize.STRING(50)
			})

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	},

	async down(queryInterface) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.dropTable('known_error_os_families', { transaction })
			await queryInterface.dropTable('known_error_software', { transaction })
			await queryInterface.dropTable('known_error_models', { transaction })
			await queryInterface.dropTable('known_error_categories', { transaction })
			await queryInterface.dropTable('known_errors', { transaction })

			await queryInterface.dropTable('manual_os_families', { transaction })
			await queryInterface.dropTable('manual_software', { transaction })
			await queryInterface.dropTable('manual_models', { transaction })
			await queryInterface.dropTable('manual_categories', { transaction })
			await queryInterface.dropTable('manuals', { transaction })
			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

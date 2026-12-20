'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.createTable(
				'softwares',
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
					publisher: {
						type: Sequelize.STRING(120),
						allowNull: false
					},
					software_type: {
						type: Sequelize.STRING(40),
						allowNull: false
					},
					license_model: {
						type: Sequelize.STRING(40),
						allowNull: false
					},
					approval_status: {
						type: Sequelize.STRING(40),
						allowNull: false,
						defaultValue: 'APPROVED'
					},
					official_url: {
						type: Sequelize.STRING(500),
						allowNull: true
					},
					description: {
						type: Sequelize.TEXT,
						allowNull: true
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

			await queryInterface.addIndex('softwares', ['software_type'], {
				name: 'idx_softwares_type',
				transaction
			})
			await queryInterface.addIndex('softwares', ['approval_status', 'is_active'], {
				name: 'idx_softwares_approval_active',
				transaction
			})

			await queryInterface.createTable(
				'software_os_compatibility',
				{
					software_id: {
						type: Sequelize.UUID,
						allowNull: false,
						primaryKey: true,
						references: {
							model: 'softwares',
							key: 'id'
						},
						onUpdate: 'CASCADE',
						onDelete: 'CASCADE'
					},
					operating_system_family_id: {
						type: Sequelize.STRING(50),
						allowNull: false,
						primaryKey: true,
						references: {
							model: 'operating_systems',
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

			await queryInterface.createTable(
				'software_licenses',
				{
					id: {
						type: Sequelize.UUID,
						primaryKey: true,
						allowNull: false
					},
					software_id: {
						type: Sequelize.UUID,
						allowNull: false,
						references: {
							model: 'softwares',
							key: 'id'
						},
						onUpdate: 'CASCADE',
						onDelete: 'RESTRICT'
					},
					license_key: {
						type: Sequelize.STRING(255),
						allowNull: true
					},
					contract_code: {
						type: Sequelize.STRING(120),
						allowNull: true
					},
					total_seats: {
						type: Sequelize.INTEGER,
						allowNull: true
					},
					purchase_date: {
						type: Sequelize.DATEONLY,
						allowNull: true
					},
					expiration_date: {
						type: Sequelize.DATEONLY,
						allowNull: true
					},
					status: {
						type: Sequelize.STRING(40),
						allowNull: false,
						defaultValue: 'ACTIVE'
					},
					notes: {
						type: Sequelize.TEXT,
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

			await queryInterface.addIndex('software_licenses', ['software_id'], {
				name: 'idx_software_licenses_software',
				transaction
			})
			await queryInterface.addIndex('software_licenses', ['status', 'expiration_date'], {
				name: 'idx_software_licenses_status_exp',
				transaction
			})

			await queryInterface.createTable(
				'software_assignments',
				{
					id: {
						type: Sequelize.UUID,
						primaryKey: true,
						allowNull: false
					},
					software_id: {
						type: Sequelize.UUID,
						allowNull: false,
						references: {
							model: 'softwares',
							key: 'id'
						},
						onUpdate: 'CASCADE',
						onDelete: 'RESTRICT'
					},
					software_license_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: {
							model: 'software_licenses',
							key: 'id'
						},
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
					},
					device_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: {
							model: 'devices',
							key: 'id'
						},
						onUpdate: 'CASCADE',
						onDelete: 'CASCADE'
					},
					employee_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: {
							model: 'employees',
							key: 'id'
						},
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
					},
					assigned_by_user_id: {
						type: Sequelize.UUID,
						allowNull: false,
						references: {
							model: 'users',
							key: 'id'
						},
						onUpdate: 'CASCADE',
						onDelete: 'RESTRICT'
					},
					installed_version: {
						type: Sequelize.STRING(80),
						allowNull: true
					},
					status: {
						type: Sequelize.STRING(40),
						allowNull: false,
						defaultValue: 'ACTIVE'
					},
					assigned_at: {
						type: Sequelize.DATE,
						allowNull: false,
						defaultValue: Sequelize.fn('NOW')
					},
					unassigned_at: {
						type: Sequelize.DATE,
						allowNull: true
					},
					notes: {
						type: Sequelize.TEXT,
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

			await queryInterface.sequelize.query(
				`
				ALTER TABLE software_assignments
				ADD CONSTRAINT chk_software_assignment_target
				CHECK (device_id IS NOT NULL OR employee_id IS NOT NULL);
			`,
				{ transaction }
			)

			await queryInterface.addIndex('software_assignments', ['software_id', 'status'], {
				name: 'idx_software_assignments_sw_status',
				transaction
			})
			await queryInterface.addIndex('software_assignments', ['software_license_id', 'status'], {
				name: 'idx_software_assignments_lic_status',
				transaction
			})
			await queryInterface.addIndex('software_assignments', ['device_id'], {
				name: 'idx_software_assignments_device',
				transaction
			})
			await queryInterface.addIndex('software_assignments', ['employee_id'], {
				name: 'idx_software_assignments_employee',
				transaction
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
			await queryInterface.dropTable('software_assignments', { transaction })
			await queryInterface.dropTable('software_licenses', { transaction })
			await queryInterface.dropTable('software_os_compatibility', { transaction })
			await queryInterface.dropTable('softwares', { transaction })
			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

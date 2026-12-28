'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.createTable(
				'todo_batches',
				{
					id: {
						type: Sequelize.UUID,
						primaryKey: true,
						allowNull: false
					},
					name: {
						type: Sequelize.STRING(180),
						allowNull: false
					},
					description: {
						type: Sequelize.TEXT,
						allowNull: true
					},
					source_type: {
						type: Sequelize.STRING(30),
						allowNull: false,
						defaultValue: 'DEVICES'
					},
					total_tasks: {
						type: Sequelize.INTEGER,
						allowNull: false,
						defaultValue: 0
					},
					created_by: {
						type: Sequelize.UUID,
						allowNull: false,
						references: { model: 'users', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'RESTRICT'
					},
					unidad_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: { model: 'unidades', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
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
				'tasks',
				{
					id: {
						type: Sequelize.UUID,
						primaryKey: true,
						allowNull: false
					},
					title: {
						type: Sequelize.TEXT,
						allowNull: false
					},
					description: {
						type: Sequelize.TEXT,
						allowNull: false
					},
					parent_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: { model: 'tasks', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
					},
					batch_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: { model: 'todo_batches', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
					},
					status: {
						type: Sequelize.STRING(30),
						allowNull: false,
						defaultValue: 'pendiente'
					},
					visibility: {
						type: Sequelize.STRING(30),
						allowNull: false,
						defaultValue: 'privada'
					},
					priority: {
						type: Sequelize.STRING(20),
						allowNull: false,
						defaultValue: 'MEDIUM'
					},
					due_date: {
						type: Sequelize.DATE,
						allowNull: true
					},
					unidad_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: { model: 'unidades', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
					},
					created_by: {
						type: Sequelize.UUID,
						allowNull: false,
						references: { model: 'users', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'RESTRICT'
					},
					assigned_to: {
						type: Sequelize.UUID,
						allowNull: true,
						references: { model: 'users', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
					},
					device_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: { model: 'devices', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
					},
					location_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: { model: 'locations', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
					},
					employee_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: { model: 'employees', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
					},
					is_encrypted: {
						type: Sequelize.BOOLEAN,
						allowNull: false,
						defaultValue: false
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
					},
					deleted_at: {
						type: Sequelize.DATE,
						allowNull: true
					}
				},
				{ transaction }
			)

			await queryInterface.addIndex('tasks', ['created_by'], { name: 'idx_tasks_created_by', transaction })
			await queryInterface.addIndex('tasks', ['assigned_to'], { name: 'idx_tasks_assigned_to', transaction })
			await queryInterface.addIndex('tasks', ['unidad_id'], { name: 'idx_tasks_unidad_id', transaction })
			await queryInterface.addIndex('tasks', ['status', 'visibility'], {
				name: 'idx_tasks_status_visibility',
				transaction
			})
			await queryInterface.addIndex('tasks', ['batch_id'], { name: 'idx_tasks_batch_id', transaction })
			await queryInterface.addIndex('tasks', ['device_id'], { name: 'idx_tasks_device_id', transaction })
			await queryInterface.addIndex('tasks', ['due_date'], { name: 'idx_tasks_due_date', transaction })

			await queryInterface.createTable(
				'todo_checklist_items',
				{
					id: {
						type: Sequelize.UUID,
						primaryKey: true,
						allowNull: false
					},
					todo_id: {
						type: Sequelize.UUID,
						allowNull: false,
						references: { model: 'tasks', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'CASCADE'
					},
					label: {
						type: Sequelize.TEXT,
						allowNull: false
					},
					is_completed: {
						type: Sequelize.BOOLEAN,
						allowNull: false,
						defaultValue: false
					},
					position: {
						type: Sequelize.INTEGER,
						allowNull: false,
						defaultValue: 0
					},
					completed_by_user_id: {
						type: Sequelize.UUID,
						allowNull: true,
						references: { model: 'users', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'SET NULL'
					},
					completed_at: {
						type: Sequelize.DATE,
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

			await queryInterface.addIndex('todo_checklist_items', ['todo_id', 'position'], {
				name: 'idx_todo_checklist_todo_pos',
				transaction
			})

			await queryInterface.createTable(
				'todo_comments',
				{
					id: {
						type: Sequelize.UUID,
						primaryKey: true,
						allowNull: false
					},
					todo_id: {
						type: Sequelize.UUID,
						allowNull: false,
						references: { model: 'tasks', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'CASCADE'
					},
					author_user_id: {
						type: Sequelize.UUID,
						allowNull: false,
						references: { model: 'users', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'RESTRICT'
					},
					body: {
						type: Sequelize.TEXT,
						allowNull: false
					},
					is_encrypted: {
						type: Sequelize.BOOLEAN,
						allowNull: false,
						defaultValue: false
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

			await queryInterface.addIndex('todo_comments', ['todo_id', 'created_at'], {
				name: 'idx_todo_comments_todo_created',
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
			await queryInterface.dropTable('todo_comments', { transaction })
			await queryInterface.dropTable('todo_checklist_items', { transaction })
			await queryInterface.dropTable('tasks', { transaction })
			await queryInterface.dropTable('todo_batches', { transaction })
			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const tables = await queryInterface.showAllTables({ transaction })
			const existing = new Set(tables.map(table => (typeof table === 'string' ? table : table.tableName)))

			if (!existing.has('ticket_areas')) {
				await queryInterface.createTable(
					'ticket_areas',
					{
						id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
						name: { type: Sequelize.STRING(120), allowNull: false, unique: true },
						code: { type: Sequelize.STRING(30), allowNull: false, unique: true },
						description: { type: Sequelize.TEXT, allowNull: true },
						icon: { type: Sequelize.STRING(60), allowNull: true },
						is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
						sort_order: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
						version: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
						created_at: { type: Sequelize.DATE, allowNull: false },
						updated_at: { type: Sequelize.DATE, allowNull: false }
					},
					{ transaction }
				)
			}

			if (!existing.has('ticket_categories')) {
				await queryInterface.createTable(
					'ticket_categories',
					{
						id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
						area_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'ticket_areas', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'RESTRICT'
						},
						name: { type: Sequelize.STRING(120), allowNull: false },
						description: { type: Sequelize.TEXT, allowNull: true },
						is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
						sort_order: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
						version: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
						created_at: { type: Sequelize.DATE, allowNull: false },
						updated_at: { type: Sequelize.DATE, allowNull: false }
					},
					{ transaction }
				)
				await queryInterface.addIndex('ticket_categories', ['area_id', 'name'], {
					name: 'idx_ticket_categories_area_name',
					unique: true,
					transaction
				})
			}

			if (!existing.has('ticket_templates')) {
				await queryInterface.createTable(
					'ticket_templates',
					{
						id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
						category_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'ticket_categories', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'RESTRICT'
						},
						name: { type: Sequelize.STRING(150), allowNull: false },
						description: { type: Sequelize.TEXT, allowNull: true },
						type: { type: Sequelize.STRING(20), allowNull: false },
						default_priority: { type: Sequelize.STRING(20), allowNull: false },
						first_response_minutes: { type: Sequelize.INTEGER, allowNull: false },
						resolution_minutes: { type: Sequelize.INTEGER, allowNull: false },
						routing_mode: { type: Sequelize.STRING(20), allowNull: false },
						default_unidad_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'unidades', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						allow_first_contact_resolution: {
							type: Sequelize.BOOLEAN,
							allowNull: false,
							defaultValue: false
						},
						requires_approval: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
						approver_strategy: { type: Sequelize.STRING(30), allowNull: true },
						approver_unidad_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'unidades', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						approver_user_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'users', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						visibility_scope: {
							type: Sequelize.STRING(30),
							allowNull: false,
							defaultValue: 'ALL_USERS'
						},
						allowed_creator_unidad_ids: {
							type: Sequelize.JSONB,
							allowNull: false,
							defaultValue: []
						},
						requires_device: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
						requires_location: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
						form_schema: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
						default_checklist: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
						suggested_manual_ids: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
						suggested_known_error_ids: { type: Sequelize.JSONB, allowNull: false, defaultValue: [] },
						is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
						sort_order: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
						version: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
						created_at: { type: Sequelize.DATE, allowNull: false },
						updated_at: { type: Sequelize.DATE, allowNull: false }
					},
					{ transaction }
				)
				await queryInterface.addIndex('ticket_templates', ['category_id', 'name'], {
					name: 'idx_ticket_templates_category_name',
					unique: true,
					transaction
				})
				await queryInterface.addIndex('ticket_templates', ['visibility_scope', 'is_active'], {
					name: 'idx_ticket_templates_visibility_active',
					transaction
				})
			}

			if (!existing.has('ticket_routing_rules')) {
				await queryInterface.createTable(
					'ticket_routing_rules',
					{
						id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
						area_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'ticket_areas', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'CASCADE'
						},
						template_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'ticket_templates', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'CASCADE'
						},
						region_id: {
							type: Sequelize.STRING,
							allowNull: true,
							references: { model: 'regions', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'CASCADE'
						},
						administrative_region_id: {
							type: Sequelize.STRING,
							allowNull: true,
							references: { model: 'administrative_regions', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'CASCADE'
						},
						target_unidad_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'unidades', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'RESTRICT'
						},
						priority: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 10 },
						is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
						created_at: { type: Sequelize.DATE, allowNull: false },
						updated_at: { type: Sequelize.DATE, allowNull: false }
					},
					{ transaction }
				)
				await queryInterface.addIndex('ticket_routing_rules', ['area_id', 'template_id', 'is_active'], {
					name: 'idx_ticket_routing_rules_lookup',
					transaction
				})
			}

			if (!existing.has('tickets')) {
				await queryInterface.createTable(
					'tickets',
					{
						id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
						code: { type: Sequelize.STRING(30), allowNull: false, unique: true },
						parent_ticket_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'tickets', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						template_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'ticket_templates', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'RESTRICT'
						},
						area_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'ticket_areas', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'RESTRICT'
						},
						category_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'ticket_categories', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'RESTRICT'
						},
						type: { type: Sequelize.STRING(20), allowNull: false },
						priority: { type: Sequelize.STRING(20), allowNull: false },
						status: { type: Sequelize.STRING(30), allowNull: false },
						title: { type: Sequelize.STRING(200), allowNull: false },
						description: { type: Sequelize.TEXT, allowNull: false },
						reporter_user_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'users', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'RESTRICT'
						},
						affected_employee_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'employees', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'RESTRICT'
						},
						assigned_unidad_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'unidades', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						assigned_to_user_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'users', key: 'id' },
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
						location_detail: { type: Sequelize.STRING(200), allowNull: true },
						contact_phone: { type: Sequelize.STRING(60), allowNull: true },
						device_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'devices', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						software_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'softwares', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						known_error_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'known_errors', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						custom_fields: { type: Sequelize.JSONB, allowNull: false, defaultValue: {} },
						first_response_due_at: { type: Sequelize.DATE, allowNull: true },
						first_responded_at: { type: Sequelize.DATE, allowNull: true },
						resolution_due_at: { type: Sequelize.DATE, allowNull: true },
						resolved_at: { type: Sequelize.DATE, allowNull: true },
						closed_at: { type: Sequelize.DATE, allowNull: true },
						sla_paused_at: { type: Sequelize.DATE, allowNull: true },
						sla_paused_minutes: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
						sla_status: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'ON_TRACK' },
						resolution_summary: { type: Sequelize.TEXT, allowNull: true },
						cancellation_reason: { type: Sequelize.TEXT, allowNull: true },
						auto_close_at: { type: Sequelize.DATE, allowNull: true },
						csat_rating: { type: Sequelize.INTEGER, allowNull: true },
						csat_comment: { type: Sequelize.TEXT, allowNull: true },
						csat_expires_at: { type: Sequelize.DATE, allowNull: true },
						resolved_by_first_contact: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
						version: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
						created_at: { type: Sequelize.DATE, allowNull: false },
						updated_at: { type: Sequelize.DATE, allowNull: false }
					},
					{ transaction }
				)

				const ticketIndexes = [
					['status'],
					['assigned_unidad_id'],
					['assigned_to_user_id'],
					['reporter_user_id'],
					['affected_employee_id'],
					['area_id'],
					['sla_status'],
					['resolution_due_at'],
					['auto_close_at']
				]
				for (const fields of ticketIndexes) {
					await queryInterface.addIndex('tickets', fields, {
						name: `idx_tickets_${fields.join('_')}`,
						transaction
					})
				}
			}

			if (!existing.has('ticket_approvals')) {
				await queryInterface.createTable(
					'ticket_approvals',
					{
						id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
						ticket_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'tickets', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'CASCADE'
						},
						approver_user_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'users', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						approver_unidad_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'unidades', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						status: { type: Sequelize.STRING(20), allowNull: false },
						comment: { type: Sequelize.TEXT, allowNull: true },
						decided_by_user_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'users', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						decided_at: { type: Sequelize.DATE, allowNull: true },
						created_at: { type: Sequelize.DATE, allowNull: false },
						updated_at: { type: Sequelize.DATE, allowNull: false }
					},
					{ transaction }
				)
				await queryInterface.addIndex('ticket_approvals', ['ticket_id', 'status'], {
					name: 'idx_ticket_approvals_ticket_status',
					transaction
				})
			}

			if (!existing.has('ticket_comments')) {
				await queryInterface.createTable(
					'ticket_comments',
					{
						id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
						ticket_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'tickets', key: 'id' },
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
						body: { type: Sequelize.TEXT, allowNull: false },
						is_internal: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
						created_at: { type: Sequelize.DATE, allowNull: false },
						updated_at: { type: Sequelize.DATE, allowNull: false }
					},
					{ transaction }
				)
				await queryInterface.addIndex('ticket_comments', ['ticket_id', 'created_at'], {
					name: 'idx_ticket_comments_ticket_created',
					transaction
				})
			}

			if (!existing.has('ticket_attachments')) {
				await queryInterface.createTable(
					'ticket_attachments',
					{
						id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
						ticket_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'tickets', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'CASCADE'
						},
						comment_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'ticket_comments', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						uploaded_by_user_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'users', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'RESTRICT'
						},
						original_name: { type: Sequelize.STRING(255), allowNull: false },
						stored_path: { type: Sequelize.STRING(500), allowNull: false },
						mime_type: { type: Sequelize.STRING(120), allowNull: false },
						size_bytes: { type: Sequelize.INTEGER, allowNull: false },
						created_at: { type: Sequelize.DATE, allowNull: false },
						updated_at: { type: Sequelize.DATE, allowNull: false }
					},
					{ transaction }
				)
				await queryInterface.addIndex('ticket_attachments', ['ticket_id'], {
					name: 'idx_ticket_attachments_ticket_id',
					transaction
				})
			}

			if (!existing.has('ticket_checklist_items')) {
				await queryInterface.createTable(
					'ticket_checklist_items',
					{
						id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
						ticket_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'tickets', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'CASCADE'
						},
						title: { type: Sequelize.STRING(255), allowNull: false },
						is_completed: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
						completed_by_user_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'users', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						completed_at: { type: Sequelize.DATE, allowNull: true },
						position: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
						created_at: { type: Sequelize.DATE, allowNull: false },
						updated_at: { type: Sequelize.DATE, allowNull: false }
					},
					{ transaction }
				)
				await queryInterface.addIndex('ticket_checklist_items', ['ticket_id', 'position'], {
					name: 'idx_ticket_checklist_ticket_position',
					transaction
				})
			}

			if (!existing.has('ticket_activities')) {
				await queryInterface.createTable(
					'ticket_activities',
					{
						id: { type: Sequelize.UUID, primaryKey: true, allowNull: false },
						ticket_id: {
							type: Sequelize.UUID,
							allowNull: false,
							references: { model: 'tickets', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'CASCADE'
						},
						actor_user_id: {
							type: Sequelize.UUID,
							allowNull: true,
							references: { model: 'users', key: 'id' },
							onUpdate: 'CASCADE',
							onDelete: 'SET NULL'
						},
						activity_type: { type: Sequelize.STRING(40), allowNull: false },
						description: { type: Sequelize.TEXT, allowNull: false },
						metadata: { type: Sequelize.JSONB, allowNull: false, defaultValue: {} },
						created_at: { type: Sequelize.DATE, allowNull: false }
					},
					{ transaction }
				)
				await queryInterface.addIndex('ticket_activities', ['ticket_id', 'created_at'], {
					name: 'idx_ticket_activities_ticket_created',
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
			const tablesToDrop = [
				'ticket_activities',
				'ticket_checklist_items',
				'ticket_attachments',
				'ticket_comments',
				'ticket_approvals',
				'tickets',
				'ticket_routing_rules',
				'ticket_templates',
				'ticket_categories',
				'ticket_areas'
			]
			const existingTables = await queryInterface.showAllTables({ transaction })
			const existing = new Set(existingTables.map(table => (typeof table === 'string' ? table : table.tableName)))
			for (const table of tablesToDrop) {
				if (existing.has(table)) {
					await queryInterface.dropTable(table, { transaction })
				}
			}
			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

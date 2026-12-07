'use strict'

const DEVICE_MONITORING_UPTIME_TABLE = 'device_monitoring_uptimes'
const LOCATION_MONITORING_UPTIME_TABLE = 'location_monitoring_uptimes'
/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.createTable(
				DEVICE_MONITORING_UPTIME_TABLE,
				{
					id: {
						type: Sequelize.UUID,
						primaryKey: true,
						allowNull: false
					},
					device_id: {
						type: Sequelize.UUID,
						allowNull: false,
						references: {
							model: 'devices',
							key: 'id'
						},
						onUpdate: 'CASCADE',
						onDelete: 'CASCADE'
					},
					status: {
						type: Sequelize.STRING(30),
						allowNull: false
					},
					started_at: {
						type: Sequelize.DATE,
						allowNull: false
					},
					ended_at: {
						type: Sequelize.DATE,
						allowNull: true
					},
					duration_seconds: {
						type: Sequelize.INTEGER,
						allowNull: true
					},
					close_reason: {
						type: Sequelize.STRING(30),
						allowNull: true
					}
				},
				{ transaction }
			)

			await queryInterface.addIndex(DEVICE_MONITORING_UPTIME_TABLE, ['device_id', 'started_at'], {
				name: 'idx_device_uptime_device_started',
				transaction
			})

			// Garantizar como máximo un registro abierto por dispositivo
			await queryInterface.sequelize.query(
				`
			CREATE UNIQUE INDEX uniq_device_uptime_active
			ON ${DEVICE_MONITORING_UPTIME_TABLE} (device_id)
			WHERE ended_at IS NULL;
		`,
				{ transaction }
			)

			await queryInterface.createTable(
				LOCATION_MONITORING_UPTIME_TABLE,
				{
					id: {
						type: Sequelize.UUID,
						primaryKey: true,
						allowNull: false
					},
					location_id: {
						type: Sequelize.UUID,
						allowNull: false,
						references: { model: 'locations', key: 'id' },
						onUpdate: 'CASCADE',
						onDelete: 'CASCADE'
					},
					status: {
						type: Sequelize.STRING(30),
						allowNull: false
					},
					started_at: {
						type: Sequelize.DATE,
						allowNull: false
					},
					ended_at: {
						type: Sequelize.DATE,
						allowNull: true
					},
					duration_seconds: {
						type: Sequelize.INTEGER,
						allowNull: true
					},
					close_reason: {
						type: Sequelize.STRING(30),
						allowNull: true
					}
				},
				{ transaction }
			)

			await queryInterface.addIndex(LOCATION_MONITORING_UPTIME_TABLE, ['location_id', 'started_at'], {
				name: 'idx_location_uptime_location_started',
				transaction
			})

			await queryInterface.sequelize.query(
				`
			CREATE UNIQUE INDEX uniq_location_uptime_active
			ON ${LOCATION_MONITORING_UPTIME_TABLE} (location_id)
			WHERE ended_at IS NULL;
		`,
				{ transaction }
			)
			await transaction.commit()
		} catch (error) {
			if (transaction) await transaction.rollback()
			console.error('❌ Error en la migración table_requirements:', error)
			throw error
		}
	},

	async down(queryInterface) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.sequelize.query(`DROP INDEX IF EXISTS uniq_device_uptime_active;`, { transaction })
			await queryInterface.removeIndex(DEVICE_MONITORING_UPTIME_TABLE, 'idx_device_uptime_device_started', {
				transaction
			})
			await queryInterface.dropTable(DEVICE_MONITORING_UPTIME_TABLE, { transaction })

			await queryInterface.sequelize.query(`DROP INDEX IF EXISTS uniq_location_uptime_active;`, { transaction })
			await queryInterface.removeIndex(LOCATION_MONITORING_UPTIME_TABLE, 'idx_location_uptime_location_started', {
				transaction
			})
			await queryInterface.dropTable(LOCATION_MONITORING_UPTIME_TABLE, { transaction })

			await transaction.commit()
		} catch (error) {
			if (transaction) await transaction.rollback()
			console.error('❌ Error al revertir la migración monitoring_uptime_tables:', error)
			throw error
		}
	}
}

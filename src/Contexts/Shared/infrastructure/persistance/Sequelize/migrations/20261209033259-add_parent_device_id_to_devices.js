'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.addColumn(
				'devices',
				'parent_device_id',
				{
					type: Sequelize.UUID,
					allowNull: true,
					references: { model: 'devices', key: 'id' },
					onUpdate: 'CASCADE',
					onDelete: 'SET NULL'
				},
				{ transaction }
			)

			await queryInterface.addIndex('devices', ['parent_device_id'], {
				name: 'device_parent_device_id_idx',
				transaction
			})

			await transaction.commit()
		} catch (error) {
			if (transaction) await transaction.rollback()
			throw error
		}
	},

	async down(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.removeIndex('devices', 'device_parent_device_id_idx', { transaction })
			await queryInterface.removeColumn('devices', 'parent_device_id', { transaction })
			await transaction.commit()
		} catch (error) {
			if (transaction) await transaction.rollback()
			throw error
		}
	}
}

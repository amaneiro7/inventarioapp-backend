'use strict'

const TABLE_NAME = 'histories'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.changeColumn(
				TABLE_NAME,
				'device_id',
				{
					type: Sequelize.UUID,
					allowNull: true
				},
				{ transaction }
			)

			await queryInterface.changeColumn(
				TABLE_NAME,
				'user_id',
				{
					type: Sequelize.UUID,
					allowNull: true
				},
				{ transaction }
			)

			await queryInterface.addColumn(
				TABLE_NAME,
				'entity_type',
				{
					type: Sequelize.STRING(60),
					allowNull: false,
					defaultValue: 'DEVICE'
				},
				{ transaction }
			)

			await queryInterface.addColumn(
				TABLE_NAME,
				'entity_id',
				{
					type: Sequelize.STRING(255),
					allowNull: true
				},
				{ transaction }
			)

			await queryInterface.sequelize.query(
				`UPDATE ${TABLE_NAME} SET entity_id = device_id::text WHERE entity_id IS NULL AND device_id IS NOT NULL;`,
				{ transaction }
			)

			await queryInterface.changeColumn(
				TABLE_NAME,
				'entity_id',
				{
					type: Sequelize.STRING(255),
					allowNull: false
				},
				{ transaction }
			)

			await queryInterface.addIndex(TABLE_NAME, ['entity_type', 'entity_id'], {
				name: 'histories_entity_type_entity_id_idx',
				transaction
			})

			await queryInterface.addIndex(TABLE_NAME, ['entity_type'], {
				name: 'histories_entity_type_idx',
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
			await queryInterface.removeIndex(TABLE_NAME, 'histories_entity_type_idx', { transaction })
			await queryInterface.removeIndex(TABLE_NAME, 'histories_entity_type_entity_id_idx', { transaction })
			await queryInterface.removeColumn(TABLE_NAME, 'entity_id', { transaction })
			await queryInterface.removeColumn(TABLE_NAME, 'entity_type', { transaction })
			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

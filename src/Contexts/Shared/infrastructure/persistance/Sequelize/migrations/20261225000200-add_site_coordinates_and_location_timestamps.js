'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.sequelize.transaction(async transaction => {
			const sitesTable = await queryInterface.describeTable('sites', { transaction })

			if (!sitesTable.latitude) {
				await queryInterface.addColumn(
					'sites',
					'latitude',
					{
						type: Sequelize.DECIMAL(10, 7),
						allowNull: true,
						defaultValue: null
					},
					{ transaction }
				)
			}

			if (!sitesTable.longitude) {
				await queryInterface.addColumn(
					'sites',
					'longitude',
					{
						type: Sequelize.DECIMAL(10, 7),
						allowNull: true,
						defaultValue: null
					},
					{ transaction }
				)
			}

			const locationsTable = await queryInterface.describeTable('locations', { transaction })

			if (!locationsTable.created_at) {
				await queryInterface.addColumn(
					'locations',
					'created_at',
					{
						type: Sequelize.DATE,
						allowNull: false,
						defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
					},
					{ transaction }
				)
			}

			if (!locationsTable.updated_at) {
				await queryInterface.addColumn(
					'locations',
					'updated_at',
					{
						type: Sequelize.DATE,
						allowNull: false,
						defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
					},
					{ transaction }
				)
			}
		})
	},

	async down(queryInterface) {
		await queryInterface.sequelize.transaction(async transaction => {
			const sitesTable = await queryInterface.describeTable('sites', { transaction })
			if (sitesTable.latitude) {
				await queryInterface.removeColumn('sites', 'latitude', { transaction })
			}
			if (sitesTable.longitude) {
				await queryInterface.removeColumn('sites', 'longitude', { transaction })
			}

			const locationsTable = await queryInterface.describeTable('locations', { transaction })
			if (locationsTable.updated_at) {
				await queryInterface.removeColumn('locations', 'updated_at', { transaction })
			}
			if (locationsTable.created_at) {
				await queryInterface.removeColumn('locations', 'created_at', { transaction })
			}
		})
	}
}

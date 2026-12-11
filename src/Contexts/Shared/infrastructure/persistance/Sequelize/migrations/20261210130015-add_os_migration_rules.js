'use strict';

const TABLE_NAME = 'operating_systems_migration_rules';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.createTable(TABLE_NAME, {
			migration_rule_id: {
				type: Sequelize.UUID,
				allowNull: false,
				primaryKey: true,
				references: {
					model: 'migration_rules',
					key: 'id'
				},
				onUpdate: 'CASCADE',
				onDelete: 'CASCADE'
			},
			operating_system_id: {
				type: Sequelize.STRING,
				allowNull: false,
				primaryKey: true,
				references: {
					model: 'operating_system_versions',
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
		});
	},

	async down(queryInterface) {
		await queryInterface.dropTable(TABLE_NAME);
	}
};

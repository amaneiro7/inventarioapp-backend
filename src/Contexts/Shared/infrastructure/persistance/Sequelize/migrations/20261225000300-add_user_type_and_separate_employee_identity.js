'use strict'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		await queryInterface.sequelize.transaction(async transaction => {
			const usersTable = await queryInterface.describeTable('users', { transaction })

			if (!usersTable.user_type) {
				await queryInterface.addColumn(
					'users',
					'user_type',
					{
						type: Sequelize.ENUM('STAFF', 'PORTAL', 'SYSTEM'),
						allowNull: false,
						defaultValue: 'STAFF'
					},
					{ transaction }
				)
			}

			const userIndexes = await queryInterface.showIndex('users', { transaction })
			const hasUserTypeIdx = userIndexes.some(idx => idx.name === 'users_user_type_idx')
			if (!hasUserTypeIdx) {
				await queryInterface.addIndex('users', ['user_type'], {
					name: 'users_user_type_idx',
					transaction
				})
			}

			// 1. Backfill users.user_type: cuentas técnicas/genéricas pasan a SYSTEM
			await queryInterface.sequelize.query(
				`
				UPDATE users u
				SET user_type = 'SYSTEM'
				FROM employees e
				WHERE u.employee_id = e.id
				  AND (
					e.type = 'generic'
					OR (e.cedula IS NULL AND e.employee_code IS NULL)
					OR u.role_id = 6
				  );
				`,
				{ transaction }
			)

			// 2. Normalizar employees.type = 'service' hacia su tipo laboral real
			await queryInterface.sequelize.query(
				`
				UPDATE employees
				SET type = CASE
					WHEN cedula IS NULL AND employee_code IS NULL AND unidad_id IS NULL THEN 'generic'::enum_employees_type
					WHEN employee_code IS NOT NULL THEN 'regular'::enum_employees_type
					ELSE 'contractor'::enum_employees_type
				END
				WHERE type = 'service';
				`,
				{ transaction }
			)

			// 3. Crear rol Portal de forma idempotente
			await queryInterface.sequelize.query(
				`
				INSERT INTO role (id, name)
				VALUES (8, 'Portal')
				ON CONFLICT (id) DO NOTHING;
				`,
				{ transaction }
			)
		})
	},

	async down(queryInterface) {
		await queryInterface.sequelize.transaction(async transaction => {
			const usersTable = await queryInterface.describeTable('users', { transaction })
			const userIndexes = await queryInterface.showIndex('users', { transaction })
			if (userIndexes.some(idx => idx.name === 'users_user_type_idx')) {
				await queryInterface.removeIndex('users', 'users_user_type_idx', { transaction })
			}
			if (usersTable.user_type) {
				await queryInterface.removeColumn('users', 'user_type', { transaction })
			}
			await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_users_user_type";', { transaction })
		})
	}
}

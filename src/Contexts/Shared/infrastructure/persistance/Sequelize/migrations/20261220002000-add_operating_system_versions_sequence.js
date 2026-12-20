'use strict'

const TABLE_NAME = 'operating_system_versions'
const SEQUENCE_NAME = 'operating_system_versions_id_seq'

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.sequelize.query(`CREATE SEQUENCE IF NOT EXISTS ${SEQUENCE_NAME};`, { transaction })

			await queryInterface.sequelize.query(
				`
				SELECT setval(
					'${SEQUENCE_NAME}',
					GREATEST(
						COALESCE(
							(SELECT MAX(id::bigint) FROM ${TABLE_NAME} WHERE id ~ '^[0-9]+$'),
							0
						),
						1
					),
					EXISTS (SELECT 1 FROM ${TABLE_NAME} WHERE id ~ '^[0-9]+$')
				);
				`,
				{ transaction }
			)

			await queryInterface.sequelize.query(
				`ALTER TABLE ${TABLE_NAME} ALTER COLUMN id SET DEFAULT nextval('${SEQUENCE_NAME}')::text;`,
				{ transaction }
			)

			await queryInterface.sequelize.query(`ALTER SEQUENCE ${SEQUENCE_NAME} OWNED BY ${TABLE_NAME}.id;`, {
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
			await queryInterface.sequelize.query(`ALTER TABLE ${TABLE_NAME} ALTER COLUMN id DROP DEFAULT;`, {
				transaction
			})
			await queryInterface.sequelize.query(`DROP SEQUENCE IF EXISTS ${SEQUENCE_NAME};`, { transaction })
			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

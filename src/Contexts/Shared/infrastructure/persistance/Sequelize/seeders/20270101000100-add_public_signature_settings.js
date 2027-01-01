'use strict'

const PUBLIC_SIGNATURE_SETTINGS = [
	{
		key: 'PUBLIC_SIGNATURE_INCLUDE_PHONE',
		value: 'true',
		type: 'boolean',
		name: 'Incluir teléfonos en firma pública / directorio',
		description:
			'Cuando está activo (true), el endpoint de firma corporativa incluye tanto extensiones como números telefónicos. En false expone únicamente extensiones.',
		group: 'security',
		is_editable: true,
		is_protected: false
	}
]

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const keys = PUBLIC_SIGNATURE_SETTINGS.map(s => s.key)
			const existingRows = await queryInterface.sequelize.query('SELECT key FROM settings WHERE key IN (:keys)', {
				replacements: { keys },
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const existingKeys = new Set(existingRows.map(row => row.key))
			const toInsert = PUBLIC_SIGNATURE_SETTINGS.filter(s => !existingKeys.has(s.key))

			if (toInsert.length > 0) {
				await queryInterface.bulkInsert('settings', toInsert, { transaction })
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
			await queryInterface.bulkDelete(
				'settings',
				{ key: PUBLIC_SIGNATURE_SETTINGS.map(s => s.key) },
				{ transaction }
			)
			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

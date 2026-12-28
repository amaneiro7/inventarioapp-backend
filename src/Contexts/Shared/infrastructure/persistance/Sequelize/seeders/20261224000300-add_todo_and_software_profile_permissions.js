'use strict'

const crypto = require('node:crypto')

/** @type {import('sequelize-cli').Migration} */
const permissionsToSeed = [
	// To-Do
	{ name: 'todos:read-list', description: 'Permite listar tareas To-Do visibles y lotes masivos.' },
	{ name: 'todos:read', description: 'Permite ver el detalle y comentar en tareas To-Do accesibles.' },
	{ name: 'todos:create', description: 'Permite crear tareas To-Do personales (privadas cifradas).' },
	{ name: 'todos:create-team', description: 'Permite crear tareas To-Do compartidas para una Unidad/equipo.' },
	{ name: 'todos:create-bulk', description: 'Permite crear lotes masivos de tareas por equipos o Excel.' },
	{ name: 'todos:assign', description: 'Permite asignar o reasignar tareas To-Do a otros usuarios.' },
	{ name: 'todos:claim', description: 'Permite auto-asignarse tareas abiertas de la cola del equipo.' },
	{ name: 'todos:update', description: 'Permite actualizar tareas To-Do y gestionar sus ítems de checklist.' },
	{ name: 'todos:delete', description: 'Permite eliminar (borrado lógico) tareas To-Do autorizadas.' },
	// Software Profiles
	{ name: 'software-profiles:read-list', description: 'Permite listar los perfiles estándar de software.' },
	{
		name: 'software-profiles:read',
		description: 'Permite ver el detalle de perfiles estándar y evaluar cumplimiento de dispositivos.'
	},
	{ name: 'software-profiles:create', description: 'Permite crear nuevos perfiles o paquetes estándar de software.' },
	{ name: 'software-profiles:update', description: 'Permite editar perfiles estándar de software.' },
	{ name: 'software-profiles:delete', description: 'Permite eliminar perfiles estándar de software.' },
	{
		name: 'software-profiles:apply',
		description: 'Permite aplicar perfiles estándar de software faltantes sobre dispositivos.'
	}
]

module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const existingRows = await queryInterface.sequelize.query('SELECT name FROM permissions', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const existingNames = new Set(existingRows.map(row => row.name))

			const now = new Date()
			const missing = permissionsToSeed
				.filter(permission => !existingNames.has(permission.name))
				.map(permission => ({
					id: crypto.randomUUID(),
					name: permission.name,
					description: permission.description,
					created_at: now,
					updated_at: now
				}))

			if (missing.length > 0) {
				await queryInterface.bulkInsert('permissions', missing, { transaction })
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	},

	async down(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			await queryInterface.bulkDelete(
				'permissions',
				{
					name: { [Sequelize.Op.in]: permissionsToSeed.map(p => p.name) }
				},
				{ transaction }
			)
			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

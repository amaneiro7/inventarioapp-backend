'use strict'

const crypto = require('node:crypto')

/** @type {import('sequelize-cli').Migration} */
const permissionsToSeed = [
	// Software
	{ name: 'software:read-list', description: 'Permite listar el catálogo de software registrado.' },
	{ name: 'software:read', description: 'Permite ver el detalle de un software.' },
	{ name: 'software:create', description: 'Permite registrar un nuevo software en el catálogo.' },
	{ name: 'software:update', description: 'Permite actualizar la información de un software existente.' },
	{ name: 'software:delete', description: 'Permite eliminar un software del catálogo.' },
	// Software Licenses
	{ name: 'software-licenses:read-list', description: 'Permite listar las licencias de software.' },
	{ name: 'software-licenses:read', description: 'Permite ver el detalle de una licencia de software.' },
	{ name: 'software-licenses:create', description: 'Permite registrar una nueva licencia de software.' },
	{ name: 'software-licenses:update', description: 'Permite actualizar una licencia de software.' },
	{ name: 'software-licenses:delete', description: 'Permite eliminar una licencia de software.' },
	// Software Assignments
	{
		name: 'software-assignments:read-list',
		description: 'Permite listar las asignaciones e instalaciones de software.'
	},
	{ name: 'software-assignments:read', description: 'Permite ver el detalle de una asignación de software.' },
	{ name: 'software-assignments:assign', description: 'Permite asignar o instalar software en equipos o empleados.' },
	{ name: 'software-assignments:unassign', description: 'Permite revocar o desinstalar software asignado.' },
	// Manuals
	{ name: 'manuals:read-list', description: 'Permite listar los manuales técnicos disponibles.' },
	{ name: 'manuals:read', description: 'Permite consultar el contenido de un manual.' },
	{ name: 'manuals:download', description: 'Permite descargar el PDF adjunto de un manual.' },
	{ name: 'manuals:create', description: 'Permite crear un nuevo manual técnico.' },
	{ name: 'manuals:update', description: 'Permite actualizar un manual existente.' },
	{ name: 'manuals:publish', description: 'Permite publicar o archivar un manual.' },
	{ name: 'manuals:delete', description: 'Permite eliminar un manual.' },
	// Known Errors
	{ name: 'known-errors:read-list', description: 'Permite listar los errores conocidos registrados.' },
	{ name: 'known-errors:read', description: 'Permite consultar el detalle y solución de un error conocido.' },
	{ name: 'known-errors:create', description: 'Permite registrar un nuevo error conocido.' },
	{ name: 'known-errors:update', description: 'Permite actualizar un error conocido.' },
	{
		name: 'known-errors:verify',
		description: 'Permite verificar o cambiar el estado de solución de un error conocido.'
	},
	{ name: 'known-errors:delete', description: 'Permite eliminar un error conocido.' },
	// Operating System Versions
	{
		name: 'operating-systems:read',
		description: 'Permite consultar el detalle de una versión de un sistema operativo.'
	},
	{ name: 'operating-systems:create', description: 'Permite registrar una nueva versión de sistema operativo.' },
	{ name: 'operating-systems:update', description: 'Permite actualizar una versión de sistema operativo.' },
	{ name: 'operating-systems:delete', description: 'Permite eliminar una versión de sistema operativo.' }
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

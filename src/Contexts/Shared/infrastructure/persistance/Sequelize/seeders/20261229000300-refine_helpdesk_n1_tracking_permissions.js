'use strict'

const crypto = require('node:crypto')

const GROUP_NAME = 'Helpdesk Nivel 1'

const RUN_JOBS_PERMISSION = {
	name: 'tickets:run-jobs',
	description: 'Permite disparar manualmente jobs administrativos de SLA y autocierre de tickets.'
}

// Permisos del perfil Helpdesk Nivel 1: Triage y Seguimiento (sin tomar, resolver, cerrar ni cancelar casos)
const HELPDESK_N1_KEEP_PERMISSIONS = [
	'ticket-catalog:read-list',
	'tickets:read-list',
	'tickets:read',
	'tickets:create-on-behalf',
	'tickets:comment-internal',
	'tickets:redirect',
	'tickets:update',
	'tickets:manage-cross-unit'
]

const HELPDESK_N1_REMOVE_PERMISSIONS = [
	'tickets:claim',
	'tickets:resolve',
	'tickets:cancel',
	'tickets:close',
	'tickets:assign',
	'tickets:approve',
	'tickets:create-for-own-unit'
]

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const now = new Date()

			// 1. Insertar permiso tickets:run-jobs si no existe
			const existingPermRows = await queryInterface.sequelize.query('SELECT id, name FROM permissions', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const permIdByName = new Map(existingPermRows.map(row => [row.name, row.id]))

			if (!permIdByName.has(RUN_JOBS_PERMISSION.name)) {
				const permId = crypto.randomUUID()
				permIdByName.set(RUN_JOBS_PERMISSION.name, permId)
				await queryInterface.bulkInsert(
					'permissions',
					[
						{
							id: permId,
							name: RUN_JOBS_PERMISSION.name,
							description: RUN_JOBS_PERMISSION.description,
							created_at: now,
							updated_at: now
						}
					],
					{ transaction }
				)
			}

			// 2. Buscar grupos involucrados
			const groupRows = await queryInterface.sequelize.query(
				'SELECT id, name FROM permission_groups WHERE name IN (:names)',
				{
					replacements: { names: [GROUP_NAME, 'Administrador del Sistema'] },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const groupIdByName = new Map(groupRows.map(row => [row.name, row.id]))

			const existingLinks = await queryInterface.sequelize.query(
				'SELECT permission_group_id, permission_id FROM asignacion_permiso_grupo',
				{ type: Sequelize.QueryTypes.SELECT, transaction }
			)
			const linkSet = new Set(existingLinks.map(l => `${l.permission_group_id}::${l.permission_id}`))

			const linksToInsert = []
			const queueLink = (groupName, permName) => {
				const gid = groupIdByName.get(groupName)
				const pid = permIdByName.get(permName)
				if (!gid || !pid) return
				const key = `${gid}::${pid}`
				if (!linkSet.has(key)) {
					linkSet.add(key)
					linksToInsert.push({
						permission_group_id: gid,
						permission_id: pid,
						created_at: now,
						updated_at: now
					})
				}
			}

			// Asignar tickets:run-jobs únicamente a Administrador del Sistema
			queueLink('Administrador del Sistema', RUN_JOBS_PERMISSION.name)

			// 3. Ajustar Helpdesk Nivel 1 a modo Triage y Seguimiento
			const helpdeskGroupId = groupIdByName.get(GROUP_NAME)
			if (helpdeskGroupId) {
				for (const permName of HELPDESK_N1_KEEP_PERMISSIONS) {
					queueLink(GROUP_NAME, permName)
				}

				const permIdsToRemove = HELPDESK_N1_REMOVE_PERMISSIONS.map(name => permIdByName.get(name)).filter(
					Boolean
				)
				if (permIdsToRemove.length > 0) {
					await queryInterface.bulkDelete(
						'asignacion_permiso_grupo',
						{
							permission_group_id: helpdeskGroupId,
							permission_id: { [Sequelize.Op.in]: permIdsToRemove }
						},
						{ transaction }
					)
				}

				await queryInterface.bulkUpdate(
					'permission_groups',
					{
						description:
							'Permite dar seguimiento a todos los tickets, abrir casos en nombre de terceros, comentar notas internas, editar datos informativos y redirigir casos sin resolverlos ni cerrarlos.',
						updated_at: now
					},
					{ id: helpdeskGroupId },
					{ transaction }
				)
			}

			if (linksToInsert.length > 0) {
				await queryInterface.bulkInsert('asignacion_permiso_grupo', linksToInsert, { transaction })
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
			const now = new Date()

			const existingPermRows = await queryInterface.sequelize.query('SELECT id, name FROM permissions', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const permIdByName = new Map(existingPermRows.map(row => [row.name, row.id]))

			const groupRows = await queryInterface.sequelize.query(
				'SELECT id FROM permission_groups WHERE name = :name LIMIT 1',
				{
					replacements: { name: GROUP_NAME },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const helpdeskGroupId = groupRows[0]?.id

			if (helpdeskGroupId) {
				const updatePermId = permIdByName.get('tickets:update')
				if (updatePermId) {
					await queryInterface.bulkDelete(
						'asignacion_permiso_grupo',
						{
							permission_group_id: helpdeskGroupId,
							permission_id: updatePermId
						},
						{ transaction }
					)
				}

				const existingLinks = await queryInterface.sequelize.query(
					'SELECT permission_id FROM asignacion_permiso_grupo WHERE permission_group_id = :gid',
					{
						replacements: { gid: helpdeskGroupId },
						type: Sequelize.QueryTypes.SELECT,
						transaction
					}
				)
				const existingSet = new Set(existingLinks.map(l => l.permission_id))
				const restoreNames = [
					'tickets:claim',
					'tickets:resolve',
					'tickets:cancel',
					'tickets:create-for-own-unit'
				]
				const toRestore = restoreNames
					.map(name => permIdByName.get(name))
					.filter(pid => pid && !existingSet.has(pid))
					.map(pid => ({
						permission_group_id: helpdeskGroupId,
						permission_id: pid,
						created_at: now,
						updated_at: now
					}))
				if (toRestore.length > 0) {
					await queryInterface.bulkInsert('asignacion_permiso_grupo', toRestore, { transaction })
				}
			}

			const runJobsId = permIdByName.get(RUN_JOBS_PERMISSION.name)
			if (runJobsId) {
				await queryInterface.bulkDelete(
					'asignacion_permiso_grupo',
					{ permission_id: runJobsId },
					{ transaction }
				)
				await queryInterface.bulkDelete('permissions', { id: runJobsId }, { transaction })
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

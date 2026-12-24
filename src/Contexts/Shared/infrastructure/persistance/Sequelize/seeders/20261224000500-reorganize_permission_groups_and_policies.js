'use strict'

const crypto = require('node:crypto')

const LEGACY_TODO_GROUP_NAME = 'Gestor de Todo'
const TODO_OPERATIVO_NAME = 'To-Do Operativo'
const TODO_COORDINACION_NAME = 'To-Do Coordinación'
const TODO_TRANSVERSAL_NAME = 'To-Do Transversal'
const TODO_COORD_PERMISSIONS = ['todos:create-team', 'todos:create-bulk', 'todos:assign']

/**
 * Definición modular de los grupos de permisos nuevos / reorganizados.
 * Todas las descripciones cumplen <= 255 caracteres (VARCHAR(255) en permission_groups).
 */
const MODULAR_GROUPS = [
	{
		name: TODO_OPERATIVO_NAME,
		description:
			'Permite crear y gestionar tareas To-Do privadas, consultar la cola del equipo, tomar tareas abiertas y actualizar su estado/checklist.',
		permissions: ['todos:read-list', 'todos:read', 'todos:create', 'todos:claim', 'todos:update', 'todos:delete']
	},
	{
		name: TODO_COORDINACION_NAME,
		description:
			'Permite crear tareas de equipo, generar lotes masivos (equipos o Excel) y asignar responsables dentro de la estructura jerárquica directa.',
		permissions: TODO_COORD_PERMISSIONS
	},
	{
		name: TODO_TRANSVERSAL_NAME,
		description:
			'Permite crear, asignar y gestionar tareas o lotes To-Do hacia unidades fuera del alcance jerárquico directo (uso exclusivo VP / PMO / Mesa de Ayuda).',
		permissions: ['todos:manage-cross-unit']
	},
	{
		name: 'Lector de Software',
		description:
			'Permite consultar el catálogo de software, licencias, asignaciones, perfiles estándar y el reporte de cumplimiento de dispositivos.',
		permissions: [
			'software:read-list',
			'software:read',
			'software-licenses:read-list',
			'software-licenses:read',
			'software-assignments:read-list',
			'software-assignments:read',
			'software-profiles:read-list',
			'software-profiles:read'
		]
	},
	{
		name: 'Operador de Software',
		description:
			'Permite asignar o revocar software en equipos/empleados y aplicar perfiles estándar faltantes sobre dispositivos.',
		permissions: ['software-assignments:assign', 'software-assignments:unassign', 'software-profiles:apply']
	},
	{
		name: 'Gestor de Software y Licencias',
		description:
			'Permite crear, actualizar y eliminar software del catálogo, licencias corporativas y perfiles estándar de software.',
		permissions: [
			'software:create',
			'software:update',
			'software:delete',
			'software-licenses:create',
			'software-licenses:update',
			'software-licenses:delete',
			'software-profiles:create',
			'software-profiles:update',
			'software-profiles:delete'
		]
	},
	{
		name: 'Lector de Base de Conocimiento',
		description:
			'Permite consultar y descargar manuales técnicos, ver errores conocidos y consultar el detalle de versiones de sistemas operativos.',
		permissions: [
			'manuals:read-list',
			'manuals:read',
			'manuals:download',
			'known-errors:read-list',
			'known-errors:read',
			'operating-systems:read'
		]
	},
	{
		name: 'Colaborador de Base de Conocimiento',
		description:
			'Permite crear y editar borradores de manuales técnicos y registrar o actualizar errores conocidos.',
		permissions: ['manuals:create', 'manuals:update', 'known-errors:create', 'known-errors:update']
	},
	{
		name: 'Gestor de Base de Conocimiento y SO',
		description:
			'Permite publicar o eliminar manuales, verificar o eliminar errores conocidos y administrar versiones de sistemas operativos.',
		permissions: [
			'manuals:publish',
			'manuals:delete',
			'known-errors:verify',
			'known-errors:delete',
			'operating-systems:create',
			'operating-systems:update',
			'operating-systems:delete'
		]
	},
	{
		name: 'Editor de Campos Críticos',
		description:
			'Permite modificar campos inmutables protegidos en dispositivos (serial, categoría, marca, modelo) y empleados (cédula, código, usuario).',
		permissions: ['devices:edit-immutable-fields', 'employees:edit-immutable-fields']
	}
]

/**
 * Permisos adicionales a vincular a grupos ya existentes (solo agrega si faltan).
 */
const EXISTING_GROUP_EXTRA_PERMISSIONS = {
	'Administrador de Configuración': ['admin:clear-cache']
}

/**
 * Ajustes aditivos sobre las políticas de acceso existentes (solo se aplican si existen por nombre en la BD).
 * En AccessPolicyResolver las políticas se suman; las políticas de cargo solo necesitan sus grupos adicionales.
 */
const POLICY_UPDATES = {
	'Soporte TI Caracas': {
		addGroups: [
			TODO_OPERATIVO_NAME,
			'Lector de Software',
			'Operador de Software',
			'Lector de Base de Conocimiento',
			'Colaborador de Base de Conocimiento'
		]
	},
	'Soporte TI Occidente': {
		addGroups: [
			TODO_OPERATIVO_NAME,
			'Lector de Software',
			'Operador de Software',
			'Lector de Base de Conocimiento',
			'Colaborador de Base de Conocimiento'
		]
	},
	'Soporte TI Occidente Manager': {
		// Hereda automáticamente toda la base de "Soporte TI Occidente" (rol=Estandar, cargo=null, misma unidad).
		// Removemos los duplicados de base y dejamos únicamente los grupos adicionales del Coordinador.
		removeGroups: [
			'Analista de Métrica',
			'Gestor de Empleados',
			'Gestor de Inventario',
			'Gestor de Ubicaciones',
			'Lector de Empleados',
			'Lector de Inventario',
			'Lector de Ubicaciones',
			'Monitor Operacional',
			TODO_OPERATIVO_NAME
		],
		addGroups: [
			'Lector de Reglas de Migración',
			'Gestor de Reglas de Migración',
			'Gestor de Usuarios',
			TODO_COORDINACION_NAME,
			'Gestor de Software y Licencias',
			'Gestor de Base de Conocimiento y SO',
			'Editor de Campos Críticos'
		]
	},
	'Soporte Tecnico Gerencial': {
		addGroups: [TODO_COORDINACION_NAME, 'Lector de Software', 'Lector de Base de Conocimiento']
	},
	'Soporte Tecnico VP': {
		addGroups: [
			TODO_OPERATIVO_NAME,
			TODO_COORDINACION_NAME,
			TODO_TRANSVERSAL_NAME,
			'Lector de Software',
			'Lector de Base de Conocimiento'
		]
	},
	Invitado: {
		addGroups: ['Lector de Software', 'Lector de Base de Conocimiento']
	}
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const now = new Date()

			// 1) Cargar catálogo de permisos existente (name -> id)
			const permRows = await queryInterface.sequelize.query('SELECT id, name FROM permissions', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const permByName = new Map(permRows.map(r => [r.name, r.id]))

			// 2) Cargar grupos existentes (name -> id)
			const loadGroupsMap = async () => {
				const rows = await queryInterface.sequelize.query('SELECT id, name FROM permission_groups', {
					type: Sequelize.QueryTypes.SELECT,
					transaction
				})
				return new Map(rows.map(r => [r.name, r.id]))
			}
			let groupByName = await loadGroupsMap()

			// 3) Reorganizar "Gestor de Todo" -> "To-Do Operativo" conservando su UUID y quitando permisos de coordinación
			if (groupByName.has(LEGACY_TODO_GROUP_NAME) && !groupByName.has(TODO_OPERATIVO_NAME)) {
				const legacyId = groupByName.get(LEGACY_TODO_GROUP_NAME)
				const operativoDef = MODULAR_GROUPS.find(g => g.name === TODO_OPERATIVO_NAME)
				await queryInterface.sequelize.query(
					'UPDATE permission_groups SET name = :newName, description = :desc, updated_at = :now WHERE id = :id',
					{
						replacements: {
							id: legacyId,
							newName: TODO_OPERATIVO_NAME,
							desc: operativoDef.description,
							now
						},
						transaction
					}
				)
				// Remover los permisos de coordinación del grupo operativo
				const coordPermIds = TODO_COORD_PERMISSIONS.map(n => permByName.get(n)).filter(Boolean)
				if (coordPermIds.length > 0) {
					await queryInterface.bulkDelete(
						'asignacion_permiso_grupo',
						{
							permission_group_id: legacyId,
							permission_id: { [Sequelize.Op.in]: coordPermIds }
						},
						{ transaction }
					)
				}
				groupByName = await loadGroupsMap()
			}

			// 4) Crear los grupos modulares faltantes
			const groupsToInsert = MODULAR_GROUPS.filter(g => !groupByName.has(g.name)).map(g => ({
				id: crypto.randomUUID(),
				name: g.name,
				description: g.description,
				created_at: now,
				updated_at: now
			}))
			if (groupsToInsert.length > 0) {
				await queryInterface.bulkInsert('permission_groups', groupsToInsert, { transaction })
				groupByName = await loadGroupsMap()
			}

			// 5) Vincular permisos a cada grupo modular y a grupos existentes (idempotente sin duplicar)
			const existingLinks = await queryInterface.sequelize.query(
				'SELECT permission_group_id, permission_id FROM asignacion_permiso_grupo',
				{ type: Sequelize.QueryTypes.SELECT, transaction }
			)
			const existingLinkSet = new Set(existingLinks.map(l => `${l.permission_group_id}::${l.permission_id}`))

			const linksToInsert = []
			const queueLink = (groupName, permName) => {
				const gid = groupByName.get(groupName)
				const pid = permByName.get(permName)
				if (!gid || !pid) return
				const key = `${gid}::${pid}`
				if (!existingLinkSet.has(key)) {
					existingLinkSet.add(key)
					linksToInsert.push({
						permission_group_id: gid,
						permission_id: pid,
						created_at: now,
						updated_at: now
					})
				}
			}

			for (const groupDef of MODULAR_GROUPS) {
				for (const permName of groupDef.permissions) {
					queueLink(groupDef.name, permName)
				}
			}
			for (const [groupName, permNames] of Object.entries(EXISTING_GROUP_EXTRA_PERMISSIONS)) {
				for (const permName of permNames) {
					queueLink(groupName, permName)
				}
			}

			if (linksToInsert.length > 0) {
				await queryInterface.bulkInsert('asignacion_permiso_grupo', linksToInsert, { transaction })
			}

			// 6) Actualizar políticas de acceso existentes (solo si existen por nombre en la BD)
			const policyRows = await queryInterface.sequelize.query('SELECT id, name FROM access_policies', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const policyByName = new Map(policyRows.map(p => [p.name, p.id]))

			const existingPolicyLinks = await queryInterface.sequelize.query(
				'SELECT access_policy_id, permission_group_id FROM access_policy_group',
				{ type: Sequelize.QueryTypes.SELECT, transaction }
			)
			const policyLinkSet = new Set(
				existingPolicyLinks.map(l => `${l.access_policy_id}::${l.permission_group_id}`)
			)

			const policyLinksToInsert = []
			for (const [policyName, changes] of Object.entries(POLICY_UPDATES)) {
				const policyId = policyByName.get(policyName)
				if (!policyId) continue

				if (Array.isArray(changes.removeGroups) && changes.removeGroups.length > 0) {
					const removeIds = changes.removeGroups.map(n => groupByName.get(n)).filter(Boolean)
					if (removeIds.length > 0) {
						await queryInterface.bulkDelete(
							'access_policy_group',
							{
								access_policy_id: policyId,
								permission_group_id: { [Sequelize.Op.in]: removeIds }
							},
							{ transaction }
						)
						for (const gid of removeIds) {
							policyLinkSet.delete(`${policyId}::${gid}`)
						}
					}
				}

				for (const groupName of changes.addGroups ?? []) {
					const gid = groupByName.get(groupName)
					if (!gid) continue
					const key = `${policyId}::${gid}`
					if (!policyLinkSet.has(key)) {
						policyLinkSet.add(key)
						policyLinksToInsert.push({
							access_policy_id: policyId,
							permission_group_id: gid,
							created_at: now,
							updated_at: now
						})
					}
				}
			}

			if (policyLinksToInsert.length > 0) {
				await queryInterface.bulkInsert('access_policy_group', policyLinksToInsert, { transaction })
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

			// Eliminar los grupos nuevos creados por este seeder (manteniendo "To-Do Operativo" para revertirlo a "Gestor de Todo")
			const newlyCreatedGroupNames = MODULAR_GROUPS.map(g => g.name).filter(n => n !== TODO_OPERATIVO_NAME)
			await queryInterface.bulkDelete(
				'permission_groups',
				{
					name: { [Sequelize.Op.in]: newlyCreatedGroupNames }
				},
				{ transaction }
			)

			// Revertir renombre de "To-Do Operativo" -> "Gestor de Todo" y restaurar los 3 permisos de coordinación si faltan
			const [opGroup] = await queryInterface.sequelize.query(
				'SELECT id FROM permission_groups WHERE name = :name',
				{
					replacements: { name: TODO_OPERATIVO_NAME },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			if (opGroup) {
				await queryInterface.sequelize.query(
					'UPDATE permission_groups SET name = :oldName, updated_at = :now WHERE id = :id',
					{
						replacements: { id: opGroup.id, oldName: LEGACY_TODO_GROUP_NAME, now },
						transaction
					}
				)

				const coordPermRows = await queryInterface.sequelize.query(
					'SELECT id, name FROM permissions WHERE name IN (:names)',
					{
						replacements: { names: TODO_COORD_PERMISSIONS },
						type: Sequelize.QueryTypes.SELECT,
						transaction
					}
				)
				const existingCoordLinks = await queryInterface.sequelize.query(
					'SELECT permission_id FROM asignacion_permiso_grupo WHERE permission_group_id = :groupId',
					{
						replacements: { groupId: opGroup.id },
						type: Sequelize.QueryTypes.SELECT,
						transaction
					}
				)
				const existingCoordSet = new Set(existingCoordLinks.map(l => l.permission_id))
				const coordLinksToRestore = coordPermRows
					.filter(p => !existingCoordSet.has(p.id))
					.map(p => ({
						permission_group_id: opGroup.id,
						permission_id: p.id,
						created_at: now,
						updated_at: now
					}))
				if (coordLinksToRestore.length > 0) {
					await queryInterface.bulkInsert('asignacion_permiso_grupo', coordLinksToRestore, { transaction })
				}
			}

			// Quitar admin:clear-cache de "Administrador de Configuración"
			const [cfgGroup] = await queryInterface.sequelize.query(
				'SELECT id FROM permission_groups WHERE name = :name',
				{
					replacements: { name: 'Administrador de Configuración' },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const [clearCachePerm] = await queryInterface.sequelize.query(
				'SELECT id FROM permissions WHERE name = :name',
				{
					replacements: { name: 'admin:clear-cache' },
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			if (cfgGroup && clearCachePerm) {
				await queryInterface.bulkDelete(
					'asignacion_permiso_grupo',
					{
						permission_group_id: cfgGroup.id,
						permission_id: clearCachePerm.id
					},
					{ transaction }
				)
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

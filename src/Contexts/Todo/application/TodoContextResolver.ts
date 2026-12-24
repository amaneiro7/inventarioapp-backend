import { type JwtPayloadUser } from '../../Auth/domain/service/GenerateToken'
import { type UserAuthorizationService } from '../../AccessControl/AccessPolicy/application/UserAuthorizationService'
import { type UnidadRepository } from '../../employee/Unidad/domain/repository/UnidadRepository'
import { Criteria } from '../../Shared/domain/criteria/Criteria'
import { PERMISSIONS } from '../../Shared/domain/permissions'
import { ADMIN_ROLE_ID } from '../../User/Role/domain/RoleOptions'
import { type TodoCurrentUser } from '../domain/entity/Todo.dto'

/**
 * @class TodoContextResolver
 * @description Resolves hierarchical Unidad descendants and RBAC capabilities for To-Do authorization.
 */
export class TodoContextResolver {
	private readonly userAuthorizationService: UserAuthorizationService
	private readonly unidadRepository: UnidadRepository

	constructor({
		userAuthorizationService,
		unidadRepository
	}: {
		userAuthorizationService: UserAuthorizationService
		unidadRepository: UnidadRepository
	}) {
		this.userAuthorizationService = userAuthorizationService
		this.unidadRepository = unidadRepository
	}

	async resolve(jwtUser: JwtPayloadUser): Promise<TodoCurrentUser> {
		const isAdmin = Number(jwtUser.roleId) === ADMIN_ROLE_ID
		const perms = isAdmin ? new Set<string>() : await this.userAuthorizationService.getUserPermissionNames(jwtUser)
		const unidadId = jwtUser.unidadId ?? null

		let accessibleUnidadIds: string[] = []
		if (unidadId && !isAdmin) {
			accessibleUnidadIds = await this.resolveUnidadSubtree(unidadId)
		}

		return {
			userId: jwtUser.sub,
			roleId: String(jwtUser.roleId),
			unidadId,
			accessibleUnidadIds,
			isAdmin,
			canCreateTeam: isAdmin || perms.has(PERMISSIONS.TODOS.CREATE_TEAM),
			canAssign: isAdmin || perms.has(PERMISSIONS.TODOS.ASSIGN)
		}
	}

	async resolveUnidadSubtree(rootUnidadId: string): Promise<string[]> {
		const result = await this.unidadRepository.searchAll(Criteria.fromPrimitives([], undefined, undefined, 1000, 1))
		const childrenMap = new Map<string, string[]>()

		for (const unit of result.data) {
			if (unit.parentId) {
				const list = childrenMap.get(unit.parentId) ?? []
				list.push(unit.id)
				childrenMap.set(unit.parentId, list)
			}
		}

		const visited = new Set<string>([rootUnidadId])
		const queue = [rootUnidadId]
		while (queue.length > 0) {
			const current = queue.shift()!
			const children = childrenMap.get(current) ?? []
			for (const childId of children) {
				if (!visited.has(childId)) {
					visited.add(childId)
					queue.push(childId)
				}
			}
		}

		return [...visited]
	}
}

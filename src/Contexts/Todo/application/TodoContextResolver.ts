import { type JwtPayloadUser } from '../../Auth/domain/service/GenerateToken'
import { type UserAuthorizationService } from '../../AccessControl/AccessPolicy/application/UserAuthorizationService'
import { type UnidadRepository } from '../../employee/Unidad/domain/repository/UnidadRepository'
import { type UserRepository } from '../../User/user/domain/Repository/UserRepository'
import { Criteria } from '../../Shared/domain/criteria/Criteria'
import { PERMISSIONS } from '../../Shared/domain/permissions'
import { ADMIN_ROLE_ID } from '../../User/Role/domain/RoleOptions'
import { type TodoCurrentUser } from '../domain/entity/Todo.dto'

/**
 * @class TodoContextResolver
 * @description Resolves hierarchical Unidad descendants, RBAC capabilities and ABAC category scope for To-Do authorization.
 */
export class TodoContextResolver {
	private readonly userAuthorizationService: UserAuthorizationService
	private readonly unidadRepository: UnidadRepository
	private readonly userRepository?: UserRepository

	constructor({
		userAuthorizationService,
		unidadRepository,
		userRepository
	}: {
		userAuthorizationService: UserAuthorizationService
		unidadRepository: UnidadRepository
		userRepository?: UserRepository
	}) {
		this.userAuthorizationService = userAuthorizationService
		this.unidadRepository = unidadRepository
		this.userRepository = userRepository
	}

	async resolve(jwtUser: JwtPayloadUser): Promise<TodoCurrentUser> {
		const isAdmin = Number(jwtUser.roleId) === ADMIN_ROLE_ID
		const liveUser = !isAdmin && this.userRepository ? await this.userRepository.findById(jwtUser.sub) : null
		const unidadId = liveUser?.employee?.unidadId ?? jwtUser.unidadId ?? null
		const effectiveJwtUser: JwtPayloadUser = {
			...jwtUser,
			unidadId: unidadId ?? jwtUser.unidadId,
			cargoId: liveUser?.employee?.cargoId ?? jwtUser.cargoId
		}

		const [perms, scope] = isAdmin
			? [new Set<string>(), { isAdmin: true, permissionGroupIds: null, allowedCategoryIds: null }]
			: await Promise.all([
					this.userAuthorizationService.getUserPermissionNames(effectiveJwtUser),
					typeof this.userAuthorizationService.resolveScope === 'function'
						? this.userAuthorizationService.resolveScope(effectiveJwtUser)
						: Promise.resolve({ isAdmin: false, permissionGroupIds: null, allowedCategoryIds: null })
				])

		let accessibleUnidadIds: string[] = []
		if (unidadId && !isAdmin) {
			accessibleUnidadIds = await this.resolveUnidadSubtree(unidadId)
		}

		return {
			userId: jwtUser.sub,
			roleId: String(jwtUser.roleId),
			unidadId,
			accessibleUnidadIds,
			allowedCategoryIds: scope.allowedCategoryIds,
			isAdmin,
			canCreateTeam: isAdmin || perms.has(PERMISSIONS.TODOS.CREATE_TEAM),
			canAssign: isAdmin || perms.has(PERMISSIONS.TODOS.ASSIGN),
			canManageCrossUnit: isAdmin || perms.has(PERMISSIONS.TODOS.MANAGE_CROSS_UNIT)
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

import type { JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import type { UserAuthorizationService } from '../../../AccessControl/AccessPolicy/application/UserAuthorizationService'
import type { UnidadRepository } from '../../../employee/Unidad/domain/repository/UnidadRepository'
import type { UserRepository } from '../../../User/user/domain/Repository/UserRepository'
import { Criteria } from '../../../Shared/domain/criteria/Criteria'
import { PERMISSIONS } from '../../../Shared/domain/permissions'
import { ADMIN_ROLE_ID } from '../../../User/Role/domain/RoleOptions'
import { UserTypeEnum } from '../../../User/user/domain/valueObject/UserType'
import type { TicketActorContext } from '../domain/entity/Ticket.dto'

/**
 * @class TicketContextResolver
 * @description Resolves hierarchical Unidad descendants and RBAC capabilities for Ticket operations.
 */
export class TicketContextResolver {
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

	async resolve(jwtUser: JwtPayloadUser): Promise<TicketActorContext> {
		const isAdmin = Number(jwtUser.roleId) === ADMIN_ROLE_ID
		const liveUser = !isAdmin && this.userRepository ? await this.userRepository.findById(jwtUser.sub) : null
		const unidadId = liveUser?.employee?.unidadId ?? jwtUser.unidadId ?? null
		const cargoId = liveUser?.employee?.cargoId ?? jwtUser.cargoId ?? null
		const effectiveJwtUser: JwtPayloadUser = {
			...jwtUser,
			unidadId,
			cargoId
		}

		const perms = isAdmin
			? new Set<string>()
			: await this.userAuthorizationService.getUserPermissionNames(effectiveJwtUser)

		const accessibleUnidadIds = unidadId && !isAdmin ? await this.resolveUnidadSubtree(unidadId) : []

		return {
			userId: jwtUser.sub,
			employeeId: jwtUser.employeeId,
			roleId: String(jwtUser.roleId),
			userType: jwtUser.userType ?? liveUser?.userType ?? UserTypeEnum.STAFF,
			unidadId,
			accessibleUnidadIds,
			isAdmin,
			canReadList: isAdmin || perms.has(PERMISSIONS.TICKETS.READ_LIST),
			canRead: isAdmin || perms.has(PERMISSIONS.TICKETS.READ),
			canCreateOnBehalf: isAdmin || perms.has(PERMISSIONS.TICKETS.CREATE_ON_BEHALF),
			canCreateForOwnUnit: isAdmin || perms.has(PERMISSIONS.TICKETS.CREATE_FOR_OWN_UNIT),
			canClaim: isAdmin || perms.has(PERMISSIONS.TICKETS.CLAIM),
			canAssign: isAdmin || perms.has(PERMISSIONS.TICKETS.ASSIGN),
			canUpdate: isAdmin || perms.has(PERMISSIONS.TICKETS.UPDATE),
			canRedirect: isAdmin || perms.has(PERMISSIONS.TICKETS.REDIRECT),
			canResolve: isAdmin || perms.has(PERMISSIONS.TICKETS.RESOLVE),
			canClose: isAdmin || perms.has(PERMISSIONS.TICKETS.CLOSE),
			canCancel: isAdmin || perms.has(PERMISSIONS.TICKETS.CANCEL),
			canApprove: isAdmin || perms.has(PERMISSIONS.TICKETS.APPROVE),
			canCommentInternal: isAdmin || perms.has(PERMISSIONS.TICKETS.COMMENT_INTERNAL),
			canManageCrossUnit: isAdmin || perms.has(PERMISSIONS.TICKETS.MANAGE_CROSS_UNIT)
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

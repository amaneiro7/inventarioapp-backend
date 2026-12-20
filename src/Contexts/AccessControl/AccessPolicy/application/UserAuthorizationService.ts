import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { Criteria } from '../../../Shared/domain/criteria/Criteria'
import { Filter } from '../../../Shared/domain/criteria/Filter'
import { Operator } from '../../../Shared/domain/criteria/FilterOperator'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import { ADMIN_ROLE_ID } from '../../../User/Role/domain/RoleOptions'
import { AuthenticationRequiredError } from '../../Permission/domain/errors/AuthenticationRequiredError'
import { PermissionDoesNotExistError } from '../../Permission/domain/errors/PermissionDoesNotExistError'
import { type PermissionRepository } from '../../Permission/domain/repository/PermissionRepository'
import { PermissionId } from '../../Permission/domain/valueObject/PermissionId'
import { PermissionGroup } from '../../PermissionGroup/domain/entity/PermissionGroup'
import { type PermissionGroupRepository } from '../../PermissionGroup/domain/repository/PermissionGroupRepository'
import { type AccessPolicyResolver } from './AccessPolicyResolver'

export interface ResolvedUserScope {
	isAdmin: boolean
	permissionGroupIds: string[] | null
	allowedCategoryIds: string[] | null
}

/**
 * @class UserAuthorizationService
 * @description Centralizes RBAC permission evaluation and ABAC category scoping using AccessPolicyResolver.
 */
export class UserAuthorizationService {
	private readonly accessPolicyResolver: AccessPolicyResolver
	private readonly permissionRepository: PermissionRepository
	private readonly permissionGroupRepository: PermissionGroupRepository

	constructor({
		accessPolicyResolver,
		permissionRepository,
		permissionGroupRepository
	}: {
		accessPolicyResolver: AccessPolicyResolver
		permissionRepository: PermissionRepository
		permissionGroupRepository: PermissionGroupRepository
	}) {
		this.accessPolicyResolver = accessPolicyResolver
		this.permissionRepository = permissionRepository
		this.permissionGroupRepository = permissionGroupRepository
	}

	isAdmin(user?: JwtPayloadUser): boolean {
		return Boolean(user && String(user.roleId) === String(ADMIN_ROLE_ID))
	}

	async resolveScope(user?: JwtPayloadUser): Promise<ResolvedUserScope> {
		if (!user) {
			return { isAdmin: false, permissionGroupIds: null, allowedCategoryIds: null }
		}
		if (this.isAdmin(user)) {
			return { isAdmin: true, permissionGroupIds: null, allowedCategoryIds: null }
		}
		if (!user.roleId) {
			return { isAdmin: false, permissionGroupIds: null, allowedCategoryIds: [] }
		}

		const { permissionGroupIds, allowedCategoryIds } = await this.accessPolicyResolver.resolveScope({
			roleId: Number(user.roleId),
			cargoId: user.cargoId,
			unidadId: user.unidadId
		})

		return {
			isAdmin: false,
			permissionGroupIds,
			allowedCategoryIds
		}
	}

	private async evaluateUserPermission(
		user: JwtPayloadUser,
		permissionName: string,
		strict: boolean
	): Promise<boolean> {
		if (!user.roleId) {
			if (strict) {
				throw new ForbiddenError('Falta el rol para resolver la política de acceso.')
			}
			return false
		}

		const { permissionGroupIds } = await this.resolveScope(user)
		if (!permissionGroupIds || permissionGroupIds.length === 0) {
			if (strict) {
				throw new ForbiddenError('Su perfil no tiene grupos de permisos asignados.')
			}
			return false
		}

		const [permissionDto, userPermissionGroups] = await Promise.all([
			this.permissionRepository.findByName(permissionName),
			this.permissionGroupRepository.findByIds(permissionGroupIds)
		])

		if (!permissionDto) {
			if (strict) {
				throw new PermissionDoesNotExistError({ permissionName })
			}
			return false
		}
		if (!userPermissionGroups || userPermissionGroups.length === 0) {
			if (strict) {
				throw new ForbiddenError('Error de integridad: Grupos de permisos no encontrados.')
			}
			return false
		}

		const requiredPermissionId = new PermissionId(permissionDto.id)
		return userPermissionGroups.some(groupDto =>
			PermissionGroup.fromPrimitives(groupDto).hasPermission(requiredPermissionId)
		)
	}

	async assertHasPermission(user: JwtPayloadUser | undefined, requiredPermissionName: string): Promise<void> {
		if (!user) {
			throw new AuthenticationRequiredError()
		}
		if (!requiredPermissionName || this.isAdmin(user)) {
			return
		}
		const allowed = await this.evaluateUserPermission(user, requiredPermissionName, true)
		if (!allowed) {
			throw new ForbiddenError(`No tienes el permiso '${requiredPermissionName}' requerido.`)
		}
	}

	async hasPermission(user: JwtPayloadUser | undefined, permissionName: string): Promise<boolean> {
		if (!user) {
			return false
		}
		if (this.isAdmin(user)) {
			return true
		}
		return this.evaluateUserPermission(user, permissionName, false)
	}

	async ensureCategoryAccess(user: JwtPayloadUser | undefined, categoryId: string): Promise<void> {
		if (!user || this.isAdmin(user)) {
			return
		}
		const { allowedCategoryIds } = await this.resolveScope(user)
		if (allowedCategoryIds !== null && !allowedCategoryIds.includes(categoryId)) {
			throw new ForbiddenError('No tienes permiso para acceder o modificar equipos de esta categoría.')
		}
	}

	async scopeCriteriaByCategories(
		user: JwtPayloadUser | undefined,
		criteria: Criteria
	): Promise<{ criteria: Criteria; isEmpty: boolean }> {
		if (!user || this.isAdmin(user)) {
			return { criteria, isEmpty: false }
		}

		const { allowedCategoryIds } = await this.resolveScope(user)
		if (allowedCategoryIds === null) {
			return { criteria, isEmpty: false }
		}
		if (allowedCategoryIds.length === 0) {
			return { criteria, isEmpty: true }
		}

		const sortedCategories = [...allowedCategoryIds].sort()
		const scopedCriteria = criteria.withFilters([
			Filter.fromValues({
				field: 'categoryId',
				operator: Operator.IN,
				value: sortedCategories.join(',')
			})
		])

		return { criteria: scopedCriteria, isEmpty: false }
	}
}

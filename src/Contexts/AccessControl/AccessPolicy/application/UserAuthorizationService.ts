import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { Criteria } from '../../../Shared/domain/criteria/Criteria'
import { Filter } from '../../../Shared/domain/criteria/Filter'
import { Operator } from '../../../Shared/domain/criteria/FilterOperator'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import { PERMISSIONS } from '../../../Shared/domain/permissions'
import { ADMIN_ROLE_ID } from '../../../User/Role/domain/RoleOptions'
import { historyEntityTypes, type HistoryEntityTypeValue } from '../../../History/domain/valueObject/HistoryEntityType'
import { AuthenticationRequiredError } from '../../Permission/domain/errors/AuthenticationRequiredError'
import { PermissionDoesNotExistError } from '../../Permission/domain/errors/PermissionDoesNotExistError'
import { type PermissionRepository } from '../../Permission/domain/repository/PermissionRepository'
import { PermissionId } from '../../Permission/domain/valueObject/PermissionId'
import { PermissionGroup } from '../../PermissionGroup/domain/entity/PermissionGroup'
import { type PermissionGroupRepository } from '../../PermissionGroup/domain/repository/PermissionGroupRepository'
import { type CacheService } from '../../../Shared/domain/CacheService'
import { TimeTolive } from '../../../Shared/domain/CacheRepository'
import { type AccessPolicyResolver } from './AccessPolicyResolver'

export interface ResolvedUserScope {
	isAdmin: boolean
	permissionGroupIds: string[] | null
	allowedCategoryIds: string[] | null
}

const HISTORY_ENTITY_PERMISSION_MAP: Record<HistoryEntityTypeValue, readonly string[]> = {
	[historyEntityTypes.DEVICE]: [PERMISSIONS.DEVICES.READ_LIST, PERMISSIONS.DEVICES.READ],
	[historyEntityTypes.EMPLOYEE]: [PERMISSIONS.EMPLOYEES.READ_LIST, PERMISSIONS.EMPLOYEES.READ],
	[historyEntityTypes.USER]: [PERMISSIONS.USERS.READ_LIST, PERMISSIONS.USERS.READ],
	[historyEntityTypes.ACCESS_POLICY]: [PERMISSIONS.ACCESS_POLICIES.READ_LIST, PERMISSIONS.ACCESS_POLICIES.READ],
	[historyEntityTypes.PERMISSION_GROUP]: [
		PERMISSIONS.PERMISSION_GROUPS.READ_LIST,
		PERMISSIONS.PERMISSION_GROUPS.READ
	],
	[historyEntityTypes.SOFTWARE]: [PERMISSIONS.SOFTWARE.READ_LIST, PERMISSIONS.SOFTWARE.READ],
	[historyEntityTypes.SOFTWARE_LICENSE]: [
		PERMISSIONS.SOFTWARE_LICENSES.READ_LIST,
		PERMISSIONS.SOFTWARE_LICENSES.READ
	],
	[historyEntityTypes.SOFTWARE_ASSIGNMENT]: [
		PERMISSIONS.SOFTWARE_ASSIGNMENTS.READ_LIST,
		PERMISSIONS.SOFTWARE_ASSIGNMENTS.READ
	],
	[historyEntityTypes.MANUAL]: [PERMISSIONS.MANUALS.READ_LIST, PERMISSIONS.MANUALS.READ],
	[historyEntityTypes.KNOWN_ERROR]: [PERMISSIONS.KNOWN_ERRORS.READ_LIST, PERMISSIONS.KNOWN_ERRORS.READ],
	[historyEntityTypes.SHIPMENT]: [PERMISSIONS.SHIPMENTS.READ_LIST, PERMISSIONS.SHIPMENTS.READ],
	[historyEntityTypes.OPERATING_SYSTEM]: [PERMISSIONS.OPERATING_SYSTEM.READ_LIST, PERMISSIONS.OPERATING_SYSTEM.READ],
	[historyEntityTypes.TODO]: [PERMISSIONS.TODOS.READ_LIST, PERMISSIONS.TODOS.READ],
	[historyEntityTypes.SOFTWARE_PROFILE]: [PERMISSIONS.SOFTWARE_PROFILES.READ_LIST, PERMISSIONS.SOFTWARE_PROFILES.READ]
}

/**
 * @class UserAuthorizationService
 * @description Centralizes RBAC permission evaluation and ABAC category scoping using AccessPolicyResolver.
 */
export class UserAuthorizationService {
	private readonly accessPolicyResolver: AccessPolicyResolver
	private readonly permissionRepository: PermissionRepository
	private readonly permissionGroupRepository: PermissionGroupRepository
	private readonly cache?: CacheService

	constructor({
		accessPolicyResolver,
		permissionRepository,
		permissionGroupRepository,
		cache
	}: {
		accessPolicyResolver: AccessPolicyResolver
		permissionRepository: PermissionRepository
		permissionGroupRepository: PermissionGroupRepository
		cache?: CacheService
	}) {
		this.accessPolicyResolver = accessPolicyResolver
		this.permissionRepository = permissionRepository
		this.permissionGroupRepository = permissionGroupRepository
		this.cache = cache
	}

	isAdmin(user?: JwtPayloadUser): boolean {
		return Boolean(user && String(user.roleId) === String(ADMIN_ROLE_ID))
	}

	private buildUserScopeCacheKey(prefix: 'scope' | 'perms', user: JwtPayloadUser): string {
		return `authz:${prefix}:role=${user.roleId}:cargo=${user.cargoId ?? 'none'}:unidad=${user.unidadId ?? 'none'}`
	}

	async invalidate(): Promise<void> {
		await this.cache?.removeCachedData({ cacheKey: 'authz:*' })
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

		const fetchScope = async (): Promise<ResolvedUserScope> => {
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

		if (this.cache) {
			return this.cache.getCachedData<ResolvedUserScope>({
				cacheKey: this.buildUserScopeCacheKey('scope', user),
				ttl: TimeTolive.LONG,
				fetchFunction: fetchScope
			})
		}

		return fetchScope()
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

	async getUserPermissionNames(user: JwtPayloadUser): Promise<Set<string>> {
		if (!user.roleId) {
			return new Set()
		}
		if (this.isAdmin(user)) {
			return new Set(Object.values(PERMISSIONS).flatMap(group => Object.values(group) as string[]))
		}

		const fetchNames = async (): Promise<string[]> => {
			const { permissionGroupIds } = await this.resolveScope(user)
			if (!permissionGroupIds || permissionGroupIds.length === 0) {
				return []
			}

			const userPermissionGroups = await this.permissionGroupRepository.findByIds(permissionGroupIds)
			if (!userPermissionGroups || userPermissionGroups.length === 0) {
				return []
			}

			const uniquePermissionIds = [
				...new Set(
					userPermissionGroups.flatMap(groupDto => PermissionGroup.fromPrimitives(groupDto).permissionsValue)
				)
			]
			if (uniquePermissionIds.length === 0) {
				return []
			}

			const permissions = await this.permissionRepository.findByIds(uniquePermissionIds)
			return permissions.map(permission => permission.name)
		}

		const names = this.cache
			? await this.cache.getCachedData<string[]>({
					cacheKey: this.buildUserScopeCacheKey('perms', user),
					ttl: TimeTolive.LONG,
					fetchFunction: fetchNames
				})
			: await fetchNames()

		return new Set(names)
	}

	async scopeHistoryCriteria(
		user: JwtPayloadUser | undefined,
		criteria: Criteria
	): Promise<{ criteria: Criteria; isEmpty: boolean }> {
		if (!user || this.isAdmin(user)) {
			return { criteria, isEmpty: false }
		}

		const [{ allowedCategoryIds }, permissionNames] = await Promise.all([
			this.resolveScope(user),
			this.getUserPermissionNames(user)
		])

		let allowedEntityTypes = (
			Object.entries(HISTORY_ENTITY_PERMISSION_MAP) as Array<[HistoryEntityTypeValue, readonly string[]]>
		)
			.filter(([, requiredPerms]) => requiredPerms.some(perm => permissionNames.has(perm)))
			.map(([entityType]) => entityType)

		if (allowedCategoryIds !== null && allowedCategoryIds.length === 0) {
			allowedEntityTypes = allowedEntityTypes.filter(type => type !== historyEntityTypes.DEVICE)
		}

		if (allowedEntityTypes.length === 0) {
			return { criteria, isEmpty: true }
		}

		let effectiveSet = new Set<string>(allowedEntityTypes)
		for (const filter of criteria.filters.value) {
			if (filter.field.value !== 'entityType') continue

			const rawValue = String(filter.value.value)
			if (filter.operator.value === Operator.EQUAL) {
				if (!effectiveSet.has(rawValue)) {
					return { criteria, isEmpty: true }
				}
				effectiveSet = new Set([rawValue])
			} else if (filter.operator.isIn()) {
				const requestedList = rawValue
					.split(',')
					.map(v => v.trim())
					.filter(Boolean)
				const intersection = requestedList.filter(v => effectiveSet.has(v))
				if (intersection.length === 0) {
					return { criteria, isEmpty: true }
				}
				effectiveSet = new Set(intersection)
			} else if (filter.operator.isNotEquals()) {
				effectiveSet.delete(rawValue)
				if (effectiveSet.size === 0) {
					return { criteria, isEmpty: true }
				}
			}
		}

		const extraFilters: Filter[] = [
			Filter.fromValues({
				field: 'entityType',
				operator: Operator.IN,
				value: [...effectiveSet].sort().join(',')
			})
		]

		if (allowedCategoryIds !== null) {
			extraFilters.push(
				Filter.fromValues({
					field: 'allowedDeviceCategoryIds',
					operator: Operator.IN,
					value: allowedCategoryIds.length > 0 ? [...allowedCategoryIds].sort().join(',') : '__NONE__'
				})
			)
		}

		const scopedCriteria = criteria
			.withoutFilter('entityType', 'allowedDeviceCategoryIds')
			.withFilters(extraFilters)

		return { criteria: scopedCriteria, isEmpty: false }
	}
}

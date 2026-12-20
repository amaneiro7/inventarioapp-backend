import { randomUUID } from 'node:crypto'
import { AccessPolicyResolver } from '../../../src/Contexts/AccessControl/AccessPolicy/application/AccessPolicyResolver'
import { UserAuthorizationService } from '../../../src/Contexts/AccessControl/AccessPolicy/application/UserAuthorizationService'
import { type AccessPolicyRepository } from '../../../src/Contexts/AccessControl/AccessPolicy/domain/repository/AccessPolicyRepository'
import { type PermissionRepository } from '../../../src/Contexts/AccessControl/Permission/domain/repository/PermissionRepository'
import { type PermissionGroupRepository } from '../../../src/Contexts/AccessControl/PermissionGroup/domain/repository/PermissionGroupRepository'
import { type JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'
import { Criteria } from '../../../src/Contexts/Shared/domain/criteria/Criteria'
import { Operator } from '../../../src/Contexts/Shared/domain/criteria/FilterOperator'
import { Filters } from '../../../src/Contexts/Shared/domain/criteria/Filters'
import { Order } from '../../../src/Contexts/Shared/domain/criteria/Order'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { ADMIN_ROLE_ID } from '../../../src/Contexts/User/Role/domain/RoleOptions'

describe('AccessPolicyResolver ABAC Scope & UserAuthorizationService', () => {
	const groupRedesId = randomUUID()
	const groupBaseId = randomUUID()
	const permEditImmutableId = randomUUID()
	const unidadRedesId = randomUUID()
	const cargoId = randomUUID()

	const makeAuthService = (policies: unknown[], groupPermissionIds: string[]) => {
		const accessPolicyRepository = {
			search: jest.fn().mockResolvedValue(policies)
		} as unknown as jest.Mocked<AccessPolicyRepository>

		const permissionRepository = {
			findByName: jest.fn().mockResolvedValue({ id: permEditImmutableId, name: 'devices:edit-immutable-fields' })
		} as unknown as jest.Mocked<PermissionRepository>

		const permissionGroupRepository = {
			findByIds: jest.fn().mockResolvedValue([
				{
					id: groupRedesId,
					name: 'Redes',
					description: 'Grupo redes',
					permissions: groupPermissionIds.map(id => ({ id, name: 'perm' }))
				}
			])
		} as unknown as jest.Mocked<PermissionGroupRepository>

		const accessPolicyResolver = new AccessPolicyResolver({ accessPolicyRepository })
		const authService = new UserAuthorizationService({
			accessPolicyResolver,
			permissionRepository,
			permissionGroupRepository
		})

		return { authService, accessPolicyResolver }
	}

	const regularUser: JwtPayloadUser = {
		sub: randomUUID(),
		employeeId: randomUUID(),
		passwordChangeAt: new Date(),
		passwordNeverExpires: true,
		roleId: '2',
		cargoId,
		unidadId: unidadRedesId,
		iat: 0,
		iss: 'SoporteTecnicoBNC'
	}

	const adminUser: JwtPayloadUser = {
		...regularUser,
		roleId: String(ADMIN_ROLE_ID)
	}

	it('should apply union of restricted allowedCategoryIds even when combined with unrestricted role policy', async () => {
		const { authService } = makeAuthService(
			[
				{
					id: randomUUID(),
					name: 'Rol Operador',
					roleId: 2,
					cargoId: null,
					unidadId: null,
					priority: 1,
					allowedCategoryIds: null,
					permissionsGroups: [{ id: groupBaseId }]
				},
				{
					id: randomUUID(),
					name: 'Unidad Redes',
					roleId: null,
					cargoId: null,
					unidadId: unidadRedesId,
					priority: 10,
					allowedCategoryIds: ['switches', 'routers'],
					permissionsGroups: [{ id: groupRedesId }]
				}
			],
			[permEditImmutableId]
		)

		const scope = await authService.resolveScope(regularUser)
		expect(scope.isAdmin).toBe(false)
		expect(scope.permissionGroupIds).toEqual([groupBaseId, groupRedesId])
		expect(scope.allowedCategoryIds).toEqual(['switches', 'routers'])

		await expect(authService.ensureCategoryAccess(regularUser, 'switches')).resolves.toBeUndefined()
		await expect(authService.ensureCategoryAccess(regularUser, 'printers')).rejects.toThrow(ForbiddenError)

		const baseCriteria = new Criteria(new Filters([]), Order.none(), 10, 1)
		const scoped = await authService.scopeCriteriaByCategories(regularUser, baseCriteria)
		expect(scoped.isEmpty).toBe(false)
		expect(scoped.criteria.filters.toPrimitives()).toContainEqual({
			field: 'categoryId',
			operator: Operator.IN,
			value: 'routers,switches'
		})
	})

	it('should bypass ABAC category restrictions and immutable field checks for ADMIN role', async () => {
		const { authService } = makeAuthService([], [])

		const scope = await authService.resolveScope(adminUser)
		expect(scope.isAdmin).toBe(true)
		expect(scope.allowedCategoryIds).toBeNull()
		await expect(authService.ensureCategoryAccess(adminUser, 'printers')).resolves.toBeUndefined()
		expect(await authService.hasPermission(adminUser, 'devices:edit-immutable-fields')).toBe(true)
	})

	it('should evaluate optional immutable permission accurately via hasPermission', async () => {
		const { authService: allowedService } = makeAuthService(
			[
				{
					id: randomUUID(),
					name: 'Full Device Editor',
					roleId: 2,
					cargoId: null,
					unidadId: null,
					priority: 1,
					allowedCategoryIds: null,
					permissionsGroups: [{ id: groupRedesId }]
				}
			],
			[permEditImmutableId]
		)
		expect(await allowedService.hasPermission(regularUser, 'devices:edit-immutable-fields')).toBe(true)

		const { authService: deniedService } = makeAuthService(
			[
				{
					id: randomUUID(),
					name: 'Limited Editor',
					roleId: 2,
					cargoId: null,
					unidadId: null,
					priority: 1,
					allowedCategoryIds: null,
					permissionsGroups: [{ id: groupRedesId }]
				}
			],
			[]
		)
		expect(await deniedService.hasPermission(regularUser, 'devices:edit-immutable-fields')).toBe(false)
	})
})

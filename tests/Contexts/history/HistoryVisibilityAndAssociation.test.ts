import { randomUUID } from 'node:crypto'
import { type IncludeOptions, Op } from 'sequelize'
import { UserAuthorizationService } from '../../../src/Contexts/AccessControl/AccessPolicy/application/UserAuthorizationService'
import { AccessPolicyResolver } from '../../../src/Contexts/AccessControl/AccessPolicy/application/AccessPolicyResolver'
import { HistoryAssociation } from '../../../src/Contexts/History/infrastructure/sequelize/HistoryAssociation'
import { Criteria } from '../../../src/Contexts/Shared/domain/criteria/Criteria'
import { Operator } from '../../../src/Contexts/Shared/domain/criteria/FilterOperator'
import { PERMISSIONS } from '../../../src/Contexts/Shared/domain/permissions'
import { ADMIN_ROLE_ID, STANDARD_ROLE_ID } from '../../../src/Contexts/User/Role/domain/RoleOptions'
import { type AccessPolicyRepository } from '../../../src/Contexts/AccessControl/AccessPolicy/domain/repository/AccessPolicyRepository'
import { type PermissionRepository } from '../../../src/Contexts/AccessControl/Permission/domain/repository/PermissionRepository'
import { type PermissionGroupRepository } from '../../../src/Contexts/AccessControl/PermissionGroup/domain/repository/PermissionGroupRepository'
import { type JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'

describe('History RBAC/ABAC Visibility & HistoryAssociation', () => {
	const groupId = randomUUID()
	const buildAuthService = ({
		allowedCategoryIds,
		grantedPermissionNames
	}: {
		allowedCategoryIds: string[] | null
		grantedPermissionNames: string[]
	}) => {
		const permissions = grantedPermissionNames.map(name => ({
			id: randomUUID(),
			name,
			description: name
		}))
		const accessPolicyRepository = {
			search: jest.fn().mockResolvedValue([
				{
					id: randomUUID(),
					name: 'Scoped Policy',
					roleId: STANDARD_ROLE_ID,
					cargoId: null,
					unidadId: null,
					priority: 1,
					allowedCategoryIds,
					permissionsGroups: [{ id: groupId, name: 'Test Group' }]
				}
			])
		} as unknown as jest.Mocked<AccessPolicyRepository>

		const permissionGroupRepository = {
			findByIds: jest.fn().mockResolvedValue([
				{
					id: groupId,
					name: 'Test Group',
					description: 'desc',
					permissions
				}
			])
		} as unknown as jest.Mocked<PermissionGroupRepository>

		const permissionRepository = {
			findByIds: jest.fn().mockResolvedValue(permissions),
			findByName: jest.fn(async (name: string) => permissions.find(p => p.name === name) ?? null)
		} as unknown as jest.Mocked<PermissionRepository>

		const accessPolicyResolver = new AccessPolicyResolver({ accessPolicyRepository })
		return new UserAuthorizationService({
			accessPolicyResolver,
			permissionRepository,
			permissionGroupRepository
		})
	}

	const standardUser: JwtPayloadUser = {
		sub: randomUUID(),
		employeeId: randomUUID(),
		roleId: String(STANDARD_ROLE_ID),
		cargoId: null,
		unidadId: null
	}

	it('should not alter History criteria for ADMIN_ROLE_ID', async () => {
		const auth = buildAuthService({ allowedCategoryIds: ['3'], grantedPermissionNames: [] })
		const adminUser: JwtPayloadUser = { ...standardUser, roleId: String(ADMIN_ROLE_ID) }
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)

		const scoped = await auth.scopeHistoryCriteria(adminUser, criteria)
		expect(scoped.isEmpty).toBe(false)
		expect(scoped.criteria.filters.toPrimitives()).toEqual([])
	})

	it('should filter History entityTypes to modules the user can read and exclude sensitive types without permission', async () => {
		const auth = buildAuthService({
			allowedCategoryIds: ['3'],
			grantedPermissionNames: [
				PERMISSIONS.HISTORY.READ_LIST,
				PERMISSIONS.DEVICES.READ_LIST,
				PERMISSIONS.EMPLOYEES.READ_LIST
			]
		})
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)

		const scoped = await auth.scopeHistoryCriteria(standardUser, criteria)
		expect(scoped.isEmpty).toBe(false)
		expect(scoped.criteria.filters.toPrimitives()).toEqual([
			{ field: 'entityType', operator: Operator.IN, value: 'DEVICE,EMPLOYEE' },
			{ field: 'allowedDeviceCategoryIds', operator: Operator.IN, value: '3' }
		])
	})

	it('should return isEmpty=true when user explicitly filters for a forbidden entityType like ACCESS_POLICY', async () => {
		const auth = buildAuthService({
			allowedCategoryIds: null,
			grantedPermissionNames: [PERMISSIONS.HISTORY.READ_LIST, PERMISSIONS.DEVICES.READ_LIST]
		})
		const criteria = Criteria.fromPrimitives(
			[{ field: 'entityType', operator: Operator.EQUAL, value: 'ACCESS_POLICY' }],
			undefined,
			undefined,
			10,
			1
		)

		const scoped = await auth.scopeHistoryCriteria(standardUser, criteria)
		expect(scoped.isEmpty).toBe(true)
	})

	it('should omit DEVICE from allowedEntityTypes when allowedCategoryIds is empty []', async () => {
		const auth = buildAuthService({
			allowedCategoryIds: [],
			grantedPermissionNames: [
				PERMISSIONS.HISTORY.READ_LIST,
				PERMISSIONS.DEVICES.READ_LIST,
				PERMISSIONS.MANUALS.READ_LIST
			]
		})
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)

		const scoped = await auth.scopeHistoryCriteria(standardUser, criteria)
		expect(scoped.isEmpty).toBe(false)
		expect(scoped.criteria.filters.toPrimitives()).toEqual([
			{ field: 'entityType', operator: Operator.IN, value: 'MANUAL' },
			{ field: 'allowedDeviceCategoryIds', operator: Operator.IN, value: '__NONE__' }
		])
	})

	it('HistoryAssociation should include employee attributes and apply allowedDeviceCategoryIds without dropping non-device rows', () => {
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)
		const result = HistoryAssociation.converFilter(criteria, {
			where: {
				entityType: { [Op.in]: ['DEVICE', 'EMPLOYEE'] },
				allowedDeviceCategoryIds: { [Op.in]: ['3'] }
			},
			limit: 10,
			offset: 0
		})

		const includes = result.include as IncludeOptions[]
		const employeeInclude = includes.find(inc => typeof inc === 'object' && inc.association === 'employee')
		const deviceInclude = includes.find(inc => typeof inc === 'object' && inc.association === 'device')

		expect(employeeInclude?.attributes).toEqual(['id', 'userName', 'name', 'lastName'])
		expect(deviceInclude?.where).toBeUndefined()
		expect(result.subQuery).toBe(false)

		const where = result.where as Record<string | symbol, unknown>
		expect(where.allowedDeviceCategoryIds).toBeUndefined()
		const andClauses = where[Op.and] as Array<Record<symbol, unknown>>
		expect(Array.isArray(andClauses)).toBe(true)
		expect(andClauses).toHaveLength(1)
		expect(andClauses[0][Op.or]).toEqual([
			{ [Op.and]: [{ deviceId: { [Op.is]: null } }, { entityType: { [Op.ne]: 'DEVICE' } }] },
			{ '$device.category_id$': { [Op.in]: ['3'] } }
		])
	})

	it('HistoryAssociation should intersect allowedDeviceCategoryIds when filtering by device serial', () => {
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)
		const result = HistoryAssociation.converFilter(criteria, {
			where: {
				serial: { [Op.iLike]: '%SN-1%' },
				allowedDeviceCategoryIds: { [Op.in]: ['1', '3'] }
			}
		})

		const includes = result.include as IncludeOptions[]
		const deviceInclude = includes.find(inc => typeof inc === 'object' && inc.association === 'device')

		expect(deviceInclude?.where).toEqual({
			serial: { [Op.iLike]: '%SN-1%' },
			categoryId: { [Op.in]: ['1', '3'] }
		})
	})
})

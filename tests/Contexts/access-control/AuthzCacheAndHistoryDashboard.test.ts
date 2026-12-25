import { randomUUID } from 'node:crypto'
import { UserAuthorizationService } from '../../../src/Contexts/AccessControl/AccessPolicy/application/UserAuthorizationService'
import { AccessPolicyResolver } from '../../../src/Contexts/AccessControl/AccessPolicy/application/AccessPolicyResolver'
import { InvalidateAccessPolicyCacheOnAccessPolicyChanged } from '../../../src/Contexts/AccessControl/AccessPolicy/application/InvalidateAccessPolicyCacheOnAccessPolicyChanged'
import { InvalidatePermissionGroupCacheOnPermissionGroupChanged } from '../../../src/Contexts/AccessControl/PermissionGroup/application/InvalidatePermissionGroupCacheOnPermissionGroupChanged'
import { InvalidatePermissionCacheOnPermissionChanged } from '../../../src/Contexts/AccessControl/Permission/application/InvalidatePermissionsCacheOnPermissionsChanged'
import { AccessPolicyUpdatedDomainEvent } from '../../../src/Contexts/AccessControl/AccessPolicy/domain/event/AccessPolicyUpdatedDomainEvent'
import { PermissionGroupUpdatedDomainEvent } from '../../../src/Contexts/AccessControl/PermissionGroup/domain/event/PermissionGroupUpdatedDomainEvent'
import { PermissionCreatedDomainEvent } from '../../../src/Contexts/AccessControl/Permission/domain/event/PermissionCreatedDomainEvent'
import { HistoryDashboard } from '../../../src/Contexts/History/application/HistoryDashboard'
import { CacheService } from '../../../src/Contexts/Shared/domain/CacheService'
import { PERMISSIONS } from '../../../src/Contexts/Shared/domain/permissions'
import { ADMIN_ROLE_ID, STANDARD_ROLE_ID } from '../../../src/Contexts/User/Role/domain/RoleOptions'
import { type CacheRepository } from '../../../src/Contexts/Shared/domain/CacheRepository'
import { type JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'

describe('Authorization Redis Cache & HistoryDashboard RBAC/ABAC', () => {
	function createInMemoryCache() {
		const store = new Map<string, string>()
		const cacheRepository = {
			get: jest.fn(async (key: string) => store.get(key) ?? null),
			set: jest.fn(async (key: string, value: string) => {
				store.set(key, value)
			}),
			del: jest.fn(async (key: string) => {
				store.delete(key)
			}),
			delByPattern: jest.fn(async (pattern: string) => {
				const prefix = pattern.replace('*', '')
				for (const key of Array.from(store.keys())) {
					if (key.startsWith(prefix)) {
						store.delete(key)
					}
				}
			})
		} as unknown as CacheRepository
		return { store, cacheRepository, cacheService: new CacheService({ cacheRepository }) }
	}

	const groupId = randomUUID()
	const permReadDevices = { id: randomUUID(), name: PERMISSIONS.DEVICES.READ_LIST, description: 'read devices' }

	const buildDeps = () => {
		const { store, cacheService } = createInMemoryCache()
		const accessPolicyRepository = {
			search: jest.fn().mockResolvedValue([
				{
					id: randomUUID(),
					name: 'Laptops Policy',
					roleId: STANDARD_ROLE_ID,
					cargoId: null,
					unidadId: null,
					priority: 1,
					allowedCategoryIds: ['3'],
					permissionsGroups: [{ id: groupId, name: 'Laptops' }]
				}
			])
		}
		const permissionGroupRepository = {
			findByIds: jest.fn().mockResolvedValue([
				{
					id: groupId,
					name: 'Laptops',
					description: 'desc',
					permissions: [permReadDevices]
				}
			])
		}
		const permissionRepository = {
			findByIds: jest.fn().mockResolvedValue([permReadDevices]),
			findByName: jest.fn().mockResolvedValue(permReadDevices)
		}

		const userAuthorizationService = new UserAuthorizationService({
			accessPolicyResolver: new AccessPolicyResolver({ accessPolicyRepository: accessPolicyRepository as never }),
			permissionRepository: permissionRepository as never,
			permissionGroupRepository: permissionGroupRepository as never,
			cache: cacheService
		})

		return {
			store,
			cacheService,
			accessPolicyRepository,
			permissionGroupRepository,
			permissionRepository,
			userAuthorizationService
		}
	}

	const standardUser: JwtPayloadUser = {
		sub: randomUUID(),
		employeeId: randomUUID(),
		roleId: String(STANDARD_ROLE_ID),
		cargoId: null,
		unidadId: null
	}

	it('should cache resolved scope and permission names across requests and invalidate on authz events', async () => {
		const { store, accessPolicyRepository, permissionGroupRepository, userAuthorizationService } = buildDeps()

		const firstScope = await userAuthorizationService.resolveScope(standardUser)
		const secondScope = await userAuthorizationService.resolveScope(standardUser)
		expect(firstScope).toEqual(secondScope)
		expect(accessPolicyRepository.search).toHaveBeenCalledTimes(1)

		const firstPerms = await userAuthorizationService.getUserPermissionNames(standardUser)
		const secondPerms = await userAuthorizationService.getUserPermissionNames(standardUser)
		expect(Array.from(firstPerms)).toEqual([PERMISSIONS.DEVICES.READ_LIST])
		expect(Array.from(secondPerms)).toEqual([PERMISSIONS.DEVICES.READ_LIST])
		expect(permissionGroupRepository.findByIds).toHaveBeenCalledTimes(1)
		expect(store.size).toBe(2)

		const policyInvalidator = new InvalidateAccessPolicyCacheOnAccessPolicyChanged({
			accessPolicyRepository: { invalidate: jest.fn().mockResolvedValue(undefined) },
			userAuthorizationService
		})
		await policyInvalidator.on(
			new AccessPolicyUpdatedDomainEvent({
				aggregateId: randomUUID(),
				changes: [{ field: 'priority', oldValue: 1, newValue: 2 }]
			})
		)
		expect(store.size).toBe(0)

		await userAuthorizationService.resolveScope(standardUser)
		expect(accessPolicyRepository.search).toHaveBeenCalledTimes(2)

		const groupInvalidator = new InvalidatePermissionGroupCacheOnPermissionGroupChanged({
			permissionGroupRepository: { invalidate: jest.fn().mockResolvedValue(undefined) },
			userAuthorizationService
		})
		await groupInvalidator.on(
			new PermissionGroupUpdatedDomainEvent({
				aggregateId: groupId,
				changes: [{ field: 'name', oldValue: 'Laptops', newValue: 'Laptops Pro' }]
			})
		)
		expect(store.size).toBe(0)

		await userAuthorizationService.getUserPermissionNames(standardUser)
		const permInvalidator = new InvalidatePermissionCacheOnPermissionChanged({
			permissionRepository: { invalidate: jest.fn().mockResolvedValue(undefined) },
			userAuthorizationService
		})
		await permInvalidator.on(
			new PermissionCreatedDomainEvent({
				aggregateId: randomUUID(),
				name: 'devices:update'
			})
		)
		expect(store.size).toBe(0)
	})

	it('HistoryDashboard should enforce devices:read* permission and pass allowedCategoryIds ABAC scope', async () => {
		const { userAuthorizationService, permissionRepository, permissionGroupRepository } = buildDeps()
		const repo = { run: jest.fn().mockResolvedValue([{ name: 'diciembre', Laptops: 4 }]) }
		const dashboard = new HistoryDashboard({
			totalChangeLastThreMonthsByCategoryRepository: repo,
			userAuthorizationService
		})

		const scopedRes = await dashboard.run(standardUser)
		expect(repo.run).toHaveBeenCalledWith({ months: 2, allowedCategoryIds: ['3'] })
		expect(scopedRes.lastThreeMonths).toHaveLength(1)

		repo.run.mockClear()
		const adminUser: JwtPayloadUser = { ...standardUser, roleId: String(ADMIN_ROLE_ID) }
		await dashboard.run(adminUser)
		expect(repo.run).toHaveBeenCalledWith({ months: 2, allowedCategoryIds: null })

		// Usuario sin permiso de lectura de dispositivos
		await userAuthorizationService.invalidate()
		permissionRepository.findByIds.mockResolvedValue([
			{ id: randomUUID(), name: PERMISSIONS.EMPLOYEES.READ_LIST, description: '' }
		])
		permissionGroupRepository.findByIds.mockResolvedValue([
			{
				id: groupId,
				name: 'HR Only',
				description: 'desc',
				permissions: [{ id: randomUUID(), name: PERMISSIONS.EMPLOYEES.READ_LIST, description: '' }]
			}
		])
		repo.run.mockClear()
		const deniedRes = await dashboard.run(standardUser)
		expect(deniedRes).toEqual({ lastThreeMonths: [] })
		expect(repo.run).not.toHaveBeenCalled()
	})
})

import { randomUUID } from 'node:crypto'
import { EmployeeUpdater } from '../../../../src/Contexts/employee/Employee/application/EmployeeUpdater'
import { EmployeeRemover } from '../../../../src/Contexts/employee/Employee/application/EmployeeRemover'
import { EmployeeTypesEnum } from '../../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeType'
import { Nationalities } from '../../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeNationality'
import { EmployeeRemovedDomainEvent } from '../../../../src/Contexts/employee/Employee/domain/event/EmployeeRemovedDomainEvent'
import { InvalidArgumentError } from '../../../../src/Contexts/Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { PERMISSIONS } from '../../../../src/Contexts/Shared/domain/permissions'
import { ADMIN_ROLE_ID, STANDARD_ROLE_ID } from '../../../../src/Contexts/User/Role/domain/RoleOptions'
import { type UserAuthorizationService } from '../../../../src/Contexts/AccessControl/AccessPolicy/application/UserAuthorizationService'
import { type EmployeeRepository } from '../../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type LocationRepository } from '../../../../src/Contexts/Location/Location/domain/repository/LocationRepository'
import { type UnidadRepository } from '../../../../src/Contexts/employee/Unidad/domain/repository/UnidadRepository'
import { type CargoRepository } from '../../../../src/Contexts/employee/Cargo/domain/repository/CargoRepository'
import { type SettingsFinder } from '../../../../src/Contexts/AppSettings/application/SettingsFinder'
import { type EventBus } from '../../../../src/Contexts/Shared/domain/event/EventBus'
import { type JwtPayloadUser } from '../../../../src/Contexts/Auth/domain/service/GenerateToken'

describe('EmployeeUpdater & EmployeeRemover', () => {
	const employeeId = randomUUID()
	const buildStoredEmployee = (overrides: Record<string, unknown> = {}) => ({
		id: employeeId,
		userName: 'aperez',
		type: EmployeeTypesEnum.REGULAR,
		name: 'Ana',
		lastName: 'Perez',
		email: 'ana.perez@bnc.com',
		isStillWorking: true,
		employeeCode: 1025,
		nationality: Nationalities.V,
		cedula: 18500123,
		locationId: randomUUID(),
		unidadId: randomUUID(),
		cargoId: randomUUID(),
		extension: [],
		phone: [],
		...overrides
	})

	const buildDeps = (storedEmployee: ReturnType<typeof buildStoredEmployee> | null = buildStoredEmployee()) => {
		const employeeRepository = {
			findById: jest.fn().mockResolvedValue(storedEmployee),
			searchByQuery: jest.fn().mockResolvedValue(null),
			save: jest.fn().mockResolvedValue(undefined),
			remove: jest.fn().mockResolvedValue(undefined)
		} as unknown as jest.Mocked<EmployeeRepository>
		const locationRepository = { findById: jest.fn() } as unknown as jest.Mocked<LocationRepository>
		const unidadRepository = { findById: jest.fn() } as unknown as jest.Mocked<UnidadRepository>
		const cargoRepository = { findById: jest.fn() } as unknown as jest.Mocked<CargoRepository>
		const settingsFinder = {
			findAsJson: jest.fn().mockResolvedValue(['bnc.com'])
		} as unknown as jest.Mocked<SettingsFinder>
		const eventBus = { publish: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<EventBus>

		return {
			employeeRepository,
			locationRepository,
			unidadRepository,
			cargoRepository,
			settingsFinder,
			eventBus
		}
	}

	it('should prevent non-admin users from modifying protected cedula even if client tries to bypass', async () => {
		const deps = buildDeps()
		const updater = new EmployeeUpdater(deps)
		const nonAdminUser = { sub: randomUUID(), employeeId, roleId: String(STANDARD_ROLE_ID) } as JwtPayloadUser

		await expect(
			updater.run({
				id: employeeId,
				params: { cedula: 19999999 },
				user: nonAdminUser
			})
		).rejects.toThrow(InvalidArgumentError)

		expect(deps.employeeRepository.save).not.toHaveBeenCalled()
	})

	it('should allow ADMIN_ROLE_ID users to modify protected cedula', async () => {
		const deps = buildDeps()
		const updater = new EmployeeUpdater(deps)
		const adminUser = { sub: randomUUID(), employeeId, roleId: String(ADMIN_ROLE_ID) } as JwtPayloadUser

		await updater.run({
			id: employeeId,
			params: { cedula: 19999999 },
			user: adminUser
		})

		expect(deps.employeeRepository.save).toHaveBeenCalledTimes(1)
		expect(deps.eventBus.publish).toHaveBeenCalledTimes(1)
	})

	it('should allow reactivating a terminated employee while blocking non-reactivation edits with InvalidArgumentError', async () => {
		const depsBlocked = buildDeps(buildStoredEmployee({ isStillWorking: false }))
		const updaterBlocked = new EmployeeUpdater(depsBlocked)

		await expect(
			updaterBlocked.run({
				id: employeeId,
				params: { name: 'Nuevo Nombre' }
			})
		).rejects.toThrow(InvalidArgumentError)

		const depsReactivate = buildDeps(buildStoredEmployee({ isStillWorking: false }))
		const updaterReactivate = new EmployeeUpdater(depsReactivate)

		await updaterReactivate.run({
			id: employeeId,
			params: { isStillWorking: true }
		})

		expect(depsReactivate.employeeRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ isStillWorking: true })
		)
	})

	it('EmployeeRemover should remove employee and publish EmployeeRemovedDomainEvent', async () => {
		const deps = buildDeps()
		const remover = new EmployeeRemover({
			employeeRepository: deps.employeeRepository,
			eventBus: deps.eventBus
		})

		await remover.run({ id: employeeId })

		expect(deps.employeeRepository.remove).toHaveBeenCalledWith(employeeId)
		expect(deps.eventBus.publish).toHaveBeenCalledTimes(1)
		const publishedEvents = deps.eventBus.publish.mock.calls[0][0]
		expect(publishedEvents[0]).toBeInstanceOf(EmployeeRemovedDomainEvent)
	})

	it('should throw ForbiddenError (403) when non-privileged user edits immutable Employee fields via UserAuthorizationService', async () => {
		const userAuthorizationService = {
			hasPermission: jest.fn().mockResolvedValue(false)
		} as unknown as jest.Mocked<UserAuthorizationService>
		const nonAdminUser = { sub: randomUUID(), employeeId, roleId: String(STANDARD_ROLE_ID) } as JwtPayloadUser

		for (const params of [
			{ cedula: 19999999 },
			{ employeeCode: 2050 },
			{ nationality: Nationalities.E },
			{ userName: 'otrousuario' }
		]) {
			const deps = buildDeps()
			const updater = new EmployeeUpdater({ ...deps, userAuthorizationService })
			await expect(updater.run({ id: employeeId, params, user: nonAdminUser })).rejects.toThrow(ForbiddenError)
			expect(userAuthorizationService.hasPermission).toHaveBeenCalledWith(
				nonAdminUser,
				PERMISSIONS.EMPLOYEES.EDIT_IMMUTABLE_FIELDS
			)
			expect(deps.employeeRepository.save).not.toHaveBeenCalled()
		}
	})

	it('should allow user with employees:edit-immutable-fields permission to edit cedula, employeeCode, nationality, and userName', async () => {
		const deps = buildDeps()
		const userAuthorizationService = {
			hasPermission: jest.fn().mockResolvedValue(true)
		} as unknown as jest.Mocked<UserAuthorizationService>
		const updater = new EmployeeUpdater({ ...deps, userAuthorizationService })
		const authorizedUser = { sub: randomUUID(), employeeId, roleId: String(STANDARD_ROLE_ID) } as JwtPayloadUser

		await updater.run({
			id: employeeId,
			params: {
				cedula: 19999999,
				employeeCode: 2050,
				nationality: Nationalities.E,
				userName: 'aperez2'
			},
			user: authorizedUser
		})

		expect(deps.employeeRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({
				cedula: 19999999,
				employeeCode: 2050,
				nationality: Nationalities.E,
				userName: 'aperez2'
			})
		)
		expect(deps.eventBus.publish).toHaveBeenCalledTimes(1)
	})
})

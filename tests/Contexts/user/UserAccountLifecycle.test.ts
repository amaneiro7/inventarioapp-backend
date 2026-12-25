import { randomUUID } from 'node:crypto'
import { CreateUserFromEmployee } from '../../../src/Contexts/User/user/application/CreateUserFromEmployee'
import { UserDisabledAccount } from '../../../src/Contexts/User/user/application/UserDisabledAccount'
import { UserReactivateAccount } from '../../../src/Contexts/User/user/application/UserReactivateAccount'
import { UserUnlockAccount } from '../../../src/Contexts/User/user/application/UserUnlockAccount'
import { type RoleRepository } from '../../../src/Contexts/User/Role/domain/repository/RoleRepository'
import { UserDoesNotExistError } from '../../../src/Contexts/User/user/domain/Errors/UserDoesNotExistError'
import { UserStatusEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserStatus'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import { PORTAL_ROLE_ID } from '../../../src/Contexts/User/Role/domain/RoleOptions'
import { EmployeeTypesEnum } from '../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeType'
import { EmployeeDoesNotExistError } from '../../../src/Contexts/employee/Employee/domain/Errors/EmployeeDoesNotExistError'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { type UserRepository } from '../../../src/Contexts/User/user/domain/Repository/UserRepository'
import { type EmployeeRepository } from '../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type SettingsFinder } from '../../../src/Contexts/AppSettings/application/SettingsFinder'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'

describe('UserAccountLifecycle (Fase 2 identity separation)', () => {
	const userId = randomUUID()
	const employeeId = randomUUID()

	const buildEmployee = (overrides: Record<string, unknown> = {}) => ({
		id: employeeId,
		name: 'Maria',
		lastName: 'Lopez',
		userName: 'mlopez',
		email: 'mlopez@example.com',
		type: EmployeeTypesEnum.REGULAR,
		isStillWorking: true,
		employeeCode: 1005,
		nationality: 'V',
		cedula: 12345678,
		locationId: null,
		unidadId: null,
		cargoId: null,
		extension: [],
		phone: [],
		version: 0,
		...overrides
	})

	const buildUser = (overrides: Record<string, unknown> = {}) => ({
		id: userId,
		employeeId,
		roleId: '2',
		userType: UserTypeEnum.STAFF,
		password: '$2b$10$hashedpasswordvalue123456789012345678901234567890123456',
		status: UserStatusEnum.ACTIVE,
		passwordChangeAt: new Date(),
		passwordNeverExpires: false,
		lastLoginAt: null,
		lastLoginIp: null,
		failedAttemps: 0,
		lockoutUntil: null,
		passwordHistory: [],
		...overrides
	})

	let userRepository: jest.Mocked<UserRepository>
	let employeeRepository: jest.Mocked<EmployeeRepository>
	let roleRepository: jest.Mocked<RoleRepository>
	let settingsFinder: jest.Mocked<SettingsFinder>
	let eventBus: jest.Mocked<EventBus>

	beforeEach(() => {
		userRepository = {
			findById: jest.fn(),
			searchByEmployeeId: jest.fn(),
			save: jest.fn().mockImplementation(async payload => ({
				...payload,
				employee: buildEmployee(),
				role: { id: Number(payload.roleId), name: 'Estandar' }
			}))
		} as unknown as jest.Mocked<UserRepository>
		employeeRepository = {
			findById: jest.fn(),
			save: jest.fn().mockResolvedValue(undefined)
		} as unknown as jest.Mocked<EmployeeRepository>
		roleRepository = {
			findById: jest.fn().mockResolvedValue({ id: 2, name: 'Estandar' })
		} as unknown as jest.Mocked<RoleRepository>
		settingsFinder = {
			run: jest.fn().mockResolvedValue({ value: '$2b$10$defaultHash1234567890123456789012345678901234567890' })
		} as unknown as jest.Mocked<SettingsFinder>
		eventBus = {
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		} as unknown as jest.Mocked<EventBus>
	})

	afterEach(() => {
		jest.restoreAllMocks()
	})

	it('UserDisabledAccount suspends user without mutating employee.type', async () => {
		userRepository.findById.mockResolvedValueOnce(buildUser() as never)

		const useCase = new UserDisabledAccount({ userRepository, employeeRepository, eventBus })
		await useCase.run({ id: userId })

		expect(employeeRepository.save).not.toHaveBeenCalled()
		expect(userRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: userId, status: UserStatusEnum.SUSPENDED })
		)
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
	})

	it('UserDisabledAccount throws when user does not exist', async () => {
		const useCase = new UserDisabledAccount({ userRepository, employeeRepository, eventBus })

		userRepository.findById.mockResolvedValueOnce(null)
		await expect(useCase.run({ id: userId })).rejects.toThrow(UserDoesNotExistError)
	})

	it('UserReactivateAccount reactivates STAFF (resets password) and PORTAL (keeps password) without mutating employee.type', async () => {
		userRepository.findById.mockResolvedValueOnce(
			buildUser({ status: UserStatusEnum.SUSPENDED, userType: UserTypeEnum.STAFF }) as never
		)
		employeeRepository.findById.mockResolvedValueOnce(buildEmployee() as never)

		const useCase = new UserReactivateAccount({ userRepository, employeeRepository, settingsFinder, eventBus })
		await useCase.run({ id: userId })

		expect(employeeRepository.save).not.toHaveBeenCalled()
		expect(settingsFinder.run).toHaveBeenCalledTimes(1)
		expect(userRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: userId, status: UserStatusEnum.ACTIVE, userType: UserTypeEnum.STAFF })
		)

		settingsFinder.run.mockClear()
		userRepository.findById.mockResolvedValueOnce(
			buildUser({
				status: UserStatusEnum.SUSPENDED,
				userType: UserTypeEnum.PORTAL,
				roleId: String(PORTAL_ROLE_ID)
			}) as never
		)
		employeeRepository.findById.mockResolvedValueOnce(buildEmployee() as never)
		await useCase.run({ id: userId })
		expect(settingsFinder.run).not.toHaveBeenCalled()
		expect(userRepository.save).toHaveBeenLastCalledWith(
			expect.objectContaining({ id: userId, status: UserStatusEnum.ACTIVE, userType: UserTypeEnum.PORTAL })
		)
	})

	it('UserReactivateAccount rejects when user is not suspended or employee is missing/inactive', async () => {
		const useCase = new UserReactivateAccount({ userRepository, employeeRepository, settingsFinder, eventBus })

		userRepository.findById.mockResolvedValueOnce(buildUser({ status: UserStatusEnum.ACTIVE }) as never)
		await expect(useCase.run({ id: userId })).rejects.toThrow(InvalidArgumentError)

		userRepository.findById.mockResolvedValueOnce(buildUser({ status: UserStatusEnum.SUSPENDED }) as never)
		employeeRepository.findById.mockResolvedValueOnce(null)
		await expect(useCase.run({ id: userId })).rejects.toThrow(EmployeeDoesNotExistError)

		userRepository.findById.mockResolvedValueOnce(buildUser({ status: UserStatusEnum.SUSPENDED }) as never)
		employeeRepository.findById.mockResolvedValueOnce(buildEmployee({ isStillWorking: false }) as never)
		await expect(useCase.run({ id: userId })).rejects.toThrow(InvalidArgumentError)
		expect(userRepository.save).not.toHaveBeenCalled()
	})

	it('CreateUserFromEmployee creates STAFF/SYSTEM without mutating employee.type and promotes existing PORTAL user to STAFF', async () => {
		const createUseCase = new CreateUserFromEmployee({
			userRepository,
			roleRepository,
			employeeRepository,
			settingsFinder,
			eventBus
		})

		employeeRepository.findById.mockResolvedValueOnce(buildEmployee({ isStillWorking: false }) as never)
		await expect(createUseCase.run({ payload: { employeeId, roleId: 2 } })).rejects.toThrow(InvalidArgumentError)
		expect(userRepository.save).not.toHaveBeenCalled()

		// Create STAFF for regular employee (no employeeRepository.save)
		employeeRepository.findById.mockResolvedValueOnce(buildEmployee() as never)
		userRepository.searchByEmployeeId.mockResolvedValueOnce(null)
		const created = await createUseCase.run({ payload: { employeeId, roleId: 2 } })
		expect(created.employeeId).toBe(employeeId)
		expect(created.userType).toBe(UserTypeEnum.STAFF)
		expect(employeeRepository.save).not.toHaveBeenCalled()
		expect(userRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ employeeId, userType: UserTypeEnum.STAFF })
		)

		// Default SYSTEM for generic employee
		employeeRepository.findById.mockResolvedValueOnce(
			buildEmployee({
				type: EmployeeTypesEnum.GENERIC,
				cedula: null,
				employeeCode: null,
				unidadId: null
			}) as never
		)
		userRepository.searchByEmployeeId.mockResolvedValueOnce(null)
		const systemUser = await createUseCase.run({ payload: { employeeId, roleId: 1 } })
		expect(systemUser.userType).toBe(UserTypeEnum.SYSTEM)

		// Promote existing PORTAL user to STAFF
		employeeRepository.findById.mockResolvedValueOnce(buildEmployee() as never)
		userRepository.searchByEmployeeId.mockResolvedValueOnce(
			buildUser({
				userType: UserTypeEnum.PORTAL,
				roleId: String(PORTAL_ROLE_ID),
				passwordNeverExpires: true
			}) as never
		)
		const promoted = await createUseCase.run({ payload: { employeeId, roleId: 2 } })
		expect(promoted.userType).toBe(UserTypeEnum.STAFF)
		expect(promoted.roleId).toBe('2')
		expect(promoted.passwordNeverExpires).toBe(false)
	})

	it('UserUnlockAccount unlocks LOCKED accounts and rejects SUSPENDED accounts', async () => {
		const unlockUseCase = new UserUnlockAccount({ userRepository, eventBus })

		userRepository.findById.mockResolvedValueOnce(buildUser({ status: UserStatusEnum.SUSPENDED }) as never)
		await expect(unlockUseCase.run({ id: userId })).rejects.toThrow(InvalidArgumentError)
		expect(userRepository.save).not.toHaveBeenCalled()

		userRepository.findById.mockResolvedValueOnce(
			buildUser({
				status: UserStatusEnum.LOCKED,
				failedAttemps: 3,
				lockoutUntil: new Date(Date.now() + 60_000)
			}) as never
		)
		await unlockUseCase.run({ id: userId })
		expect(userRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: userId, status: UserStatusEnum.ACTIVE, failedAttemps: 0 })
		)
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
	})
})

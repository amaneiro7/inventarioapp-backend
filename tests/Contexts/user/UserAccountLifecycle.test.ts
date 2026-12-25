import { randomUUID } from 'node:crypto'
import { sequelize } from '../../../src/Contexts/Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { CreateUserFromEmployee } from '../../../src/Contexts/User/user/application/CreateUserFromEmployee'
import { UserDisabledAccount } from '../../../src/Contexts/User/user/application/UserDisabledAccount'
import { UserReactivateAccount } from '../../../src/Contexts/User/user/application/UserReactivateAccount'
import { UserUnlockAccount } from '../../../src/Contexts/User/user/application/UserUnlockAccount'
import { type RoleRepository } from '../../../src/Contexts/User/Role/domain/repository/RoleRepository'
import { UserDoesNotExistError } from '../../../src/Contexts/User/user/domain/Errors/UserDoesNotExistError'
import { UserStatusEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserStatus'
import { EmployeeTypesEnum } from '../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeType'
import { EmployeeDoesNotExistError } from '../../../src/Contexts/employee/Employee/domain/Errors/EmployeeDoesNotExistError'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { type UserRepository } from '../../../src/Contexts/User/user/domain/Repository/UserRepository'
import { type EmployeeRepository } from '../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type SettingsFinder } from '../../../src/Contexts/AppSettings/application/SettingsFinder'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'

describe('UserAccountLifecycle (UserDisabledAccount & UserReactivateAccount)', () => {
	const userId = randomUUID()
	const employeeId = randomUUID()

	const buildEmployee = (overrides: Record<string, unknown> = {}) => ({
		id: employeeId,
		name: 'Maria',
		lastName: 'Lopez',
		userName: 'mlopez',
		email: 'mlopez@example.com',
		type: EmployeeTypesEnum.SERVICE,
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
	const fakeTx = { id: 'tx-1' }

	beforeEach(() => {
		jest.spyOn(sequelize, 'transaction').mockImplementation(async (cb: (t: never) => Promise<unknown>) =>
			cb(fakeTx as never)
		)
		userRepository = {
			findById: jest.fn(),
			searchByEmployeeId: jest.fn(),
			save: jest.fn().mockImplementation(async payload => ({
				...payload,
				employee: buildEmployee({ type: EmployeeTypesEnum.SERVICE }),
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

	it('UserDisabledAccount suspends user, unmarks employee as service, and publishes events', async () => {
		userRepository.findById.mockResolvedValueOnce(buildUser() as never)
		employeeRepository.findById.mockResolvedValueOnce(buildEmployee() as never)

		const useCase = new UserDisabledAccount({ userRepository, employeeRepository, eventBus })
		await useCase.run({ id: userId })

		expect(employeeRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: employeeId, type: EmployeeTypesEnum.REGULAR }),
			fakeTx
		)
		expect(userRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: userId, status: UserStatusEnum.SUSPENDED }),
			fakeTx
		)
		expect(eventBus.publish).toHaveBeenCalledTimes(2)
	})

	it('UserDisabledAccount throws when user or employee does not exist', async () => {
		const useCase = new UserDisabledAccount({ userRepository, employeeRepository, eventBus })

		userRepository.findById.mockResolvedValueOnce(null)
		await expect(useCase.run({ id: userId })).rejects.toThrow(UserDoesNotExistError)

		userRepository.findById.mockResolvedValueOnce(buildUser() as never)
		employeeRepository.findById.mockResolvedValueOnce(null)
		await expect(useCase.run({ id: userId })).rejects.toThrow(EmployeeDoesNotExistError)
	})

	it('UserReactivateAccount reactivates suspended user and marks employee as service', async () => {
		userRepository.findById.mockResolvedValueOnce(buildUser({ status: UserStatusEnum.SUSPENDED }) as never)
		employeeRepository.findById.mockResolvedValueOnce(buildEmployee({ type: EmployeeTypesEnum.REGULAR }) as never)

		const useCase = new UserReactivateAccount({ userRepository, employeeRepository, settingsFinder, eventBus })
		await useCase.run({ id: userId })

		expect(employeeRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: employeeId, type: EmployeeTypesEnum.SERVICE }),
			fakeTx
		)
		expect(userRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: userId, status: UserStatusEnum.ACTIVE }),
			fakeTx
		)
		expect(eventBus.publish).toHaveBeenCalledTimes(2)
	})

	it('UserReactivateAccount rejects when user is not suspended', async () => {
		userRepository.findById.mockResolvedValueOnce(buildUser({ status: UserStatusEnum.ACTIVE }) as never)

		const useCase = new UserReactivateAccount({ userRepository, employeeRepository, settingsFinder, eventBus })
		await expect(useCase.run({ id: userId })).rejects.toThrow(InvalidArgumentError)
		expect(userRepository.save).not.toHaveBeenCalled()
	})

	it('CreateUserFromEmployee rejects inactive employee and saves atomically with domain events', async () => {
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

		employeeRepository.findById.mockResolvedValueOnce(
			buildEmployee({ type: EmployeeTypesEnum.REGULAR, isStillWorking: true }) as never
		)
		userRepository.searchByEmployeeId.mockResolvedValueOnce(null)
		const created = await createUseCase.run({ payload: { employeeId, roleId: 2 } })
		expect(created.employeeId).toBe(employeeId)
		expect(employeeRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: employeeId, type: EmployeeTypesEnum.SERVICE }),
			fakeTx
		)
		expect(userRepository.save).toHaveBeenCalledWith(expect.objectContaining({ employeeId }), fakeTx)
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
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

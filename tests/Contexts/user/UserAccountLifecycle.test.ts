import { randomUUID } from 'node:crypto'
import { UserDisabledAccount } from '../../../src/Contexts/User/user/application/UserDisabledAccount'
import { UserReactivateAccount } from '../../../src/Contexts/User/user/application/UserReactivateAccount'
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
	let settingsFinder: jest.Mocked<SettingsFinder>
	let eventBus: jest.Mocked<EventBus>

	beforeEach(() => {
		userRepository = {
			findById: jest.fn(),
			save: jest.fn().mockResolvedValue(undefined)
		} as unknown as jest.Mocked<UserRepository>
		employeeRepository = {
			findById: jest.fn(),
			save: jest.fn().mockResolvedValue(undefined)
		} as unknown as jest.Mocked<EmployeeRepository>
		settingsFinder = {
			run: jest.fn().mockResolvedValue({ value: '$2b$10$defaultHash1234567890123456789012345678901234567890' })
		} as unknown as jest.Mocked<SettingsFinder>
		eventBus = {
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		} as unknown as jest.Mocked<EventBus>
	})

	it('UserDisabledAccount suspends user, unmarks employee as service, and publishes events', async () => {
		userRepository.findById.mockResolvedValueOnce(buildUser() as never)
		employeeRepository.findById.mockResolvedValueOnce(buildEmployee() as never)

		const useCase = new UserDisabledAccount({ userRepository, employeeRepository, eventBus })
		await useCase.run({ id: userId })

		expect(employeeRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: employeeId, type: EmployeeTypesEnum.REGULAR })
		)
		expect(userRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: userId, status: UserStatusEnum.SUSPENDED })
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
			expect.objectContaining({ id: employeeId, type: EmployeeTypesEnum.SERVICE })
		)
		expect(userRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: userId, status: UserStatusEnum.ACTIVE })
		)
		expect(eventBus.publish).toHaveBeenCalledTimes(2)
	})

	it('UserReactivateAccount rejects when user is not suspended', async () => {
		userRepository.findById.mockResolvedValueOnce(buildUser({ status: UserStatusEnum.ACTIVE }) as never)

		const useCase = new UserReactivateAccount({ userRepository, employeeRepository, settingsFinder, eventBus })
		await expect(useCase.run({ id: userId })).rejects.toThrow(InvalidArgumentError)
		expect(userRepository.save).not.toHaveBeenCalled()
	})
})

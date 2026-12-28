import { UserLoginLocal } from '../../../src/Contexts/Auth/application/UserLoginLocal'
import { type UserRepository } from '../../../src/Contexts/User/user/domain/Repository/UserRepository'
import { type EmployeeRepository } from '../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type SettingsFinder } from '../../../src/Contexts/AppSettings/application/SettingsFinder'
import { PasswordService } from '../../../src/Contexts/User/user/domain/service/PasswordService'
import { type EmployeePrimitives } from '../../../src/Contexts/employee/Employee/domain/entity/Employee.dto'
import { EmployeeTypesEnum } from '../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeType'
import { type User as UserDto } from '../../../src/Contexts/User/user/domain/entity/User.dto'
import { UserStatusEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserStatus'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import { InvalidCredentialsError } from '../../../src/Contexts/Auth/domain/error/InvalidCredentialsError'
import { AccountLockedError } from '../../../src/Contexts/Auth/domain/error/AccountLockedError'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'

describe('UserLoginLocal', () => {
	let userRepositoryMock: jest.Mocked<UserRepository>
	let employeeRepositoryMock: jest.Mocked<EmployeeRepository>
	let settingsFinderMock: jest.Mocked<SettingsFinder>
	let eventBusMock: jest.Mocked<EventBus>
	let userLoginLocal: UserLoginLocal

	const employeePrimitives: EmployeePrimitives = {
		id: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
		name: 'John',
		lastName: 'Doe',
		userName: 'johndoe',
		email: 'john.doe@example.com',
		type: EmployeeTypesEnum.REGULAR,
		isStillWorking: true,
		employeeCode: null,
		nationality: null,
		cedula: null,
		locationId: null,
		unidadId: null,
		cargoId: null,
		extension: [],
		phone: []
	}

	const userPrimitives: UserDto = {
		id: '07b2914d-9a6c-4633-961a-26de38399b8f',
		employeeId: employeePrimitives.id,
		roleId: 1,
		password: 'hashedPassword',
		status: UserStatusEnum.ACTIVE,
		passwordChangeAt: new Date(),
		passwordNeverExpires: false,
		lastLoginAt: null,
		lastLoginIp: null,
		failedAttemps: 0,
		lockoutUntil: null,
		passwordHistory: ['hashedPassword']
	}

	beforeEach(() => {
		jest.restoreAllMocks()

		userRepositoryMock = {
			searchByEmployeeId: jest.fn(),
			save: jest.fn()
		} as unknown as jest.Mocked<UserRepository>

		employeeRepositoryMock = {
			findByUserName: jest.fn(),
			findByEmail: jest.fn()
		} as unknown as jest.Mocked<EmployeeRepository>

		settingsFinderMock = {
			findAsArray: jest.fn().mockResolvedValue(['example.com']),
			findAsNumber: jest.fn().mockResolvedValue(30)
		} as unknown as jest.Mocked<SettingsFinder>

		eventBusMock = {
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		} as unknown as jest.Mocked<EventBus>

		userLoginLocal = new UserLoginLocal({
			userRepository: userRepositoryMock,
			employeeRepository: employeeRepositoryMock,
			settingsFinder: settingsFinderMock,
			eventBus: eventBusMock
		})
	})

	it('should login successfully with username (single save + updated fields + event)', async () => {
		employeeRepositoryMock.findByUserName.mockResolvedValue(employeePrimitives as never)
		userRepositoryMock.searchByEmployeeId.mockResolvedValue(userPrimitives as never)
		jest.spyOn(PasswordService, 'compare').mockReturnValue(true)

		const result = await userLoginLocal.run({
			userNameOrEmail: '  johndoe  ',
			password: 'password123',
			currentIp: '10.0.0.2'
		})

		expect(result.id).toBe(userPrimitives.id)
		expect(result.status).toBe(UserStatusEnum.ACTIVE)
		expect(result.failedAttemps).toBe(0)
		expect(result.lastLoginAt).toBeInstanceOf(Date)
		expect(result.lastLoginIp).toBe('10.0.0.2')
		expect(employeeRepositoryMock.findByUserName).toHaveBeenCalledWith('johndoe')
		expect(userRepositoryMock.searchByEmployeeId).toHaveBeenCalledWith(employeePrimitives.id)
		expect(PasswordService.compare).toHaveBeenCalledWith('password123', 'hashedPassword')
		expect(userRepositoryMock.save).toHaveBeenCalledTimes(1)
		expect(eventBusMock.publish).toHaveBeenCalledTimes(1)
	})

	it('should login successfully with email', async () => {
		employeeRepositoryMock.findByEmail.mockResolvedValue(employeePrimitives as never)
		userRepositoryMock.searchByEmployeeId.mockResolvedValue(userPrimitives as never)
		jest.spyOn(PasswordService, 'compare').mockReturnValue(true)

		const result = await userLoginLocal.run({ userNameOrEmail: 'john.doe@example.com', password: 'password123' })

		expect(result.id).toBe(userPrimitives.id)
		expect(result.lastLoginAt).toBeInstanceOf(Date)
		expect(employeeRepositoryMock.findByEmail).toHaveBeenCalledWith('john.doe@example.com')
		expect(userRepositoryMock.save).toHaveBeenCalledTimes(1)
	})

	it('should throw InvalidCredentialsError if employee does not exist', async () => {
		employeeRepositoryMock.findByUserName.mockResolvedValue(null)
		await expect(userLoginLocal.run({ userNameOrEmail: 'nonexistent', password: 'password123' })).rejects.toThrow(
			InvalidCredentialsError
		)
	})

	it('should allow local login for REGULAR employee with STAFF user and reject PORTAL userType', async () => {
		employeeRepositoryMock.findByUserName.mockResolvedValue({
			...employeePrimitives,
			type: EmployeeTypesEnum.REGULAR
		} as never)
		userRepositoryMock.searchByEmployeeId.mockResolvedValue({
			...userPrimitives,
			userType: UserTypeEnum.PORTAL
		} as never)
		await expect(userLoginLocal.run({ userNameOrEmail: 'johndoe', password: 'password123' })).rejects.toThrow(
			InvalidCredentialsError
		)

		userRepositoryMock.searchByEmployeeId.mockResolvedValue({
			...userPrimitives,
			userType: UserTypeEnum.STAFF
		} as never)
		jest.spyOn(PasswordService, 'compare').mockReturnValue(true)
		const result = await userLoginLocal.run({ userNameOrEmail: 'johndoe', password: 'password123' })
		expect(result.userType).toBe(UserTypeEnum.STAFF)
	})

	it('should throw InvalidCredentialsError if employee is not still working', async () => {
		employeeRepositoryMock.findByUserName.mockResolvedValue({
			...employeePrimitives,
			isStillWorking: false
		} as never)
		await expect(userLoginLocal.run({ userNameOrEmail: 'johndoe', password: 'password123' })).rejects.toThrow(
			InvalidCredentialsError
		)
	})

	it('should throw InvalidCredentialsError if user does not exist for employee', async () => {
		employeeRepositoryMock.findByUserName.mockResolvedValue(employeePrimitives as never)
		userRepositoryMock.searchByEmployeeId.mockResolvedValue(null)
		await expect(userLoginLocal.run({ userNameOrEmail: 'johndoe', password: 'password123' })).rejects.toThrow(
			InvalidCredentialsError
		)
	})

	it('should throw AccountLockedError for a locked account', async () => {
		employeeRepositoryMock.findByUserName.mockResolvedValue(employeePrimitives as never)
		userRepositoryMock.searchByEmployeeId.mockResolvedValue({
			...userPrimitives,
			status: UserStatusEnum.LOCKED,
			lockoutUntil: new Date(Date.now() + 600_000)
		} as never)

		await expect(userLoginLocal.run({ userNameOrEmail: 'johndoe', password: 'password123' })).rejects.toThrow(
			AccountLockedError
		)
	})

	it('should throw InvalidCredentialsError and increment failed attempts for incorrect password', async () => {
		employeeRepositoryMock.findByUserName.mockResolvedValue(employeePrimitives as never)
		userRepositoryMock.searchByEmployeeId.mockResolvedValue(userPrimitives as never)
		jest.spyOn(PasswordService, 'compare').mockReturnValue(false)

		await expect(userLoginLocal.run({ userNameOrEmail: 'johndoe', password: 'wrongpassword' })).rejects.toThrow(
			InvalidCredentialsError
		)
		expect(userRepositoryMock.save).toHaveBeenCalledWith(
			expect.objectContaining({
				failedAttemps: 1
			})
		)
		expect(eventBusMock.publish).toHaveBeenCalledTimes(1)
	})

	it('should reject SUSPENDED user with InvalidCredentialsError', async () => {
		employeeRepositoryMock.findByUserName.mockResolvedValue(employeePrimitives as never)
		userRepositoryMock.searchByEmployeeId.mockResolvedValue({
			...userPrimitives,
			status: UserStatusEnum.SUSPENDED
		} as never)

		await expect(userLoginLocal.run({ userNameOrEmail: 'johndoe', password: 'password123' })).rejects.toThrow(
			InvalidCredentialsError
		)
		expect(userRepositoryMock.save).not.toHaveBeenCalled()
	})

	it('should auto-unlock LOCKED user when lockoutUntil has expired', async () => {
		employeeRepositoryMock.findByUserName.mockResolvedValue(employeePrimitives as never)
		userRepositoryMock.searchByEmployeeId.mockResolvedValue({
			...userPrimitives,
			status: UserStatusEnum.LOCKED,
			failedAttemps: 3,
			lockoutUntil: new Date(Date.now() - 60_000)
		} as never)
		jest.spyOn(PasswordService, 'compare').mockReturnValue(true)

		const result = await userLoginLocal.run({ userNameOrEmail: 'johndoe', password: 'password123' })
		expect(result.status).toBe(UserStatusEnum.ACTIVE)
		expect(result.failedAttemps).toBe(0)
		expect(userRepositoryMock.save).toHaveBeenCalledTimes(2)
		expect(eventBusMock.publish).toHaveBeenCalledTimes(2)
	})
})

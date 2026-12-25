import { randomUUID } from 'node:crypto'
import { AuthRefreshTokenUseCase } from '../../../src/Contexts/Auth/application/AuthRefhreshTokenUseCase'
import { PasswordExpiredError } from '../../../src/Contexts/Auth/domain/error/PasswordExpiredError'
import { UserDoesNotExistError } from '../../../src/Contexts/User/user/domain/Errors/UserDoesNotExistError'
import { UserStatusEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserStatus'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import { EmployeeTypesEnum } from '../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeType'
import { PORTAL_ROLE_ID } from '../../../src/Contexts/User/Role/domain/RoleOptions'
import { type JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'
import { type UserRepository } from '../../../src/Contexts/User/user/domain/Repository/UserRepository'
import { type EmployeeRepository } from '../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type SettingsFinder } from '../../../src/Contexts/AppSettings/application/SettingsFinder'

describe('AuthRefreshTokenUseCase', () => {
	const userId = randomUUID()
	const employeeId = randomUUID()

	const buildEmployee = (overrides: Record<string, unknown> = {}) => ({
		id: employeeId,
		name: 'Carlos',
		lastName: 'Perez',
		userName: 'cperez',
		email: 'cperez@corp.test',
		type: EmployeeTypesEnum.REGULAR,
		isStillWorking: true,
		employeeCode: 2001,
		nationality: 'V',
		cedula: 9876543,
		locationId: null,
		unidadId: null,
		cargoId: null,
		extension: [],
		phone: [],
		version: 0,
		...overrides
	})

	const buildUser = (overrides: Record<string, unknown> = {}, empOverrides: Record<string, unknown> = {}) => ({
		id: userId,
		employeeId,
		roleId: '2',
		userType: UserTypeEnum.STAFF,
		password: '$2b$10$hashedpasswordvalue123456789012345678901234567890123456',
		status: UserStatusEnum.ACTIVE,
		passwordChangeAt: new Date(),
		passwordNeverExpires: false,
		lastLoginAt: new Date(),
		lastLoginIp: '127.0.0.1',
		failedAttemps: 0,
		lockoutUntil: null,
		passwordHistory: [],
		role: { id: 2, name: 'Estandar' },
		employee: buildEmployee(empOverrides),
		...overrides
	})

	let userRepository: jest.Mocked<UserRepository>
	let employeeRepository: jest.Mocked<EmployeeRepository>
	let settingsFinder: jest.Mocked<SettingsFinder>
	let useCase: AuthRefreshTokenUseCase

	beforeEach(() => {
		userRepository = {
			findById: jest.fn(),
			searchByEmployeeId: jest.fn()
		} as unknown as jest.Mocked<UserRepository>
		employeeRepository = { findById: jest.fn() } as unknown as jest.Mocked<EmployeeRepository>
		settingsFinder = { findAsNumber: jest.fn().mockResolvedValue(90) } as unknown as jest.Mocked<SettingsFinder>
		useCase = new AuthRefreshTokenUseCase({ userRepository, employeeRepository, settingsFinder })
	})

	it('refreshes local session for active STAFF user regardless of employee labor type and rejects PORTAL', async () => {
		userRepository.findById.mockResolvedValueOnce(buildUser() as never)

		const res = await useCase.run({ sub: userId, employeeId, roleId: '2', authMethod: 'local' } as JwtPayloadUser)
		expect(res.accessToken).toBeDefined()
		expect(res.refreshToken).toBeDefined()
		expect(res.user.userType).toBe(UserTypeEnum.STAFF)

		userRepository.findById.mockResolvedValueOnce(buildUser({ userType: UserTypeEnum.PORTAL }) as never)
		await expect(
			useCase.run({
				sub: userId,
				employeeId,
				roleId: String(PORTAL_ROLE_ID),
				authMethod: 'local'
			} as JwtPayloadUser)
		).rejects.toThrow(UserDoesNotExistError)
	})

	it('rejects local refresh when user is missing or suspended', async () => {
		userRepository.findById.mockResolvedValueOnce(null)
		await expect(
			useCase.run({ sub: userId, employeeId, roleId: '2', authMethod: 'local' } as JwtPayloadUser)
		).rejects.toThrow(UserDoesNotExistError)

		userRepository.findById.mockResolvedValueOnce(buildUser({ status: UserStatusEnum.SUSPENDED }) as never)
		await expect(
			useCase.run({ sub: userId, employeeId, roleId: '2', authMethod: 'local' } as JwtPayloadUser)
		).rejects.toThrow(UserDoesNotExistError)
	})

	it('throws PasswordExpiredError for local session with expired password', async () => {
		const oldDate = new Date(Date.now() - 120 * 24 * 60 * 60 * 1000)
		userRepository.findById.mockResolvedValueOnce(buildUser({ passwordChangeAt: oldDate }) as never)

		await expect(
			useCase.run({ sub: userId, employeeId, roleId: '2', authMethod: 'local' } as JwtPayloadUser)
		).rejects.toThrow(PasswordExpiredError)
	})

	it('refreshes LDAP session for persisted PORTAL user and rejects missing/SYSTEM/inactive users', async () => {
		userRepository.findById.mockResolvedValueOnce(
			buildUser({
				userType: UserTypeEnum.PORTAL,
				roleId: String(PORTAL_ROLE_ID),
				role: { id: PORTAL_ROLE_ID, name: 'Portal' }
			}) as never
		)

		const res = await useCase.run({
			sub: userId,
			employeeId,
			roleId: String(PORTAL_ROLE_ID),
			authMethod: 'ldap'
		} as JwtPayloadUser)
		expect(res.accessToken).toBeDefined()
		expect(res.user.roleId).toBe(String(PORTAL_ROLE_ID))
		expect(res.user.userType).toBe(UserTypeEnum.PORTAL)

		userRepository.findById.mockResolvedValueOnce(null)
		userRepository.searchByEmployeeId.mockResolvedValueOnce(null)
		await expect(
			useCase.run({
				sub: userId,
				employeeId,
				roleId: String(PORTAL_ROLE_ID),
				authMethod: 'ldap'
			} as JwtPayloadUser)
		).rejects.toThrow(UserDoesNotExistError)

		userRepository.findById.mockResolvedValueOnce(buildUser({ userType: UserTypeEnum.SYSTEM }) as never)
		await expect(
			useCase.run({
				sub: userId,
				employeeId,
				roleId: '6',
				authMethod: 'ldap'
			} as JwtPayloadUser)
		).rejects.toThrow(UserDoesNotExistError)

		userRepository.findById.mockResolvedValueOnce(
			buildUser({ userType: UserTypeEnum.PORTAL }, { isStillWorking: false }) as never
		)
		await expect(
			useCase.run({
				sub: userId,
				employeeId,
				roleId: String(PORTAL_ROLE_ID),
				authMethod: 'ldap'
			} as JwtPayloadUser)
		).rejects.toThrow(UserDoesNotExistError)
	})
})

import { randomUUID } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { AuthRefreshTokenController } from '../../../src/apps/controllers/auth/auth.refreshtoken.controller'
import { config } from '../../../src/Contexts/Shared/infrastructure/config'
import { type TokenDenylistService } from '../../../src/Contexts/Auth/domain/service/TokenDenylistService'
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

describe('AuthRefreshTokenController (rotation)', () => {
	function createMockResponse() {
		const res = {
			status: jest.fn().mockReturnThis(),
			cookie: jest.fn().mockReturnThis(),
			send: jest.fn().mockReturnThis()
		}
		return res as unknown as jest.Mocked<Response>
	}

	it('revokes consumed refresh token with remaining exp TTL and sets rotated HttpOnly cookie', async () => {
		const refreshTokenUseCase = {
			run: jest.fn().mockResolvedValue({
				user: { id: 'u1', userType: UserTypeEnum.STAFF },
				accessToken: 'new-access-token',
				refreshToken: 'new-rotated-refresh-token'
			})
		} as unknown as AuthRefreshTokenUseCase
		const addToDenylist = jest.fn().mockResolvedValue(undefined)
		const controller = new AuthRefreshTokenController({
			refreshTokenUseCase,
			tokenDenylistService: { addToDenylist } as unknown as TokenDenylistService
		})

		const exp = Math.floor(Date.now() / 1000) + 1800
		const req = {
			user: { sub: 'u1', employeeId: 'e1', roleId: '2', exp },
			cookies: { refreshToken: 'old-refresh-token' }
		} as unknown as Request
		const res = createMockResponse()
		const next = jest.fn() as NextFunction

		await controller.run(req, res, next)

		expect(next).not.toHaveBeenCalled()
		expect(addToDenylist).toHaveBeenCalledTimes(1)
		expect(addToDenylist).toHaveBeenCalledWith('old-refresh-token', expect.any(Number))
		const ttl = addToDenylist.mock.calls[0][1] as number
		expect(ttl).toBeGreaterThan(1790)
		expect(ttl).toBeLessThanOrEqual(1800)

		expect(res.cookie).toHaveBeenCalledWith('refreshToken', 'new-rotated-refresh-token', {
			httpOnly: true,
			secure: config.isProd,
			sameSite: 'strict',
			maxAge: 1000 * 60 * 60 * 24 * config.refreshTokenExpiresIn
		})
		expect(res.status).toHaveBeenCalledWith(200)
		expect(res.send).toHaveBeenCalledWith({
			user: { id: 'u1', userType: UserTypeEnum.STAFF },
			accessToken: 'new-access-token'
		})
	})

	it('does not revoke token or set cookie when refreshTokenUseCase fails', async () => {
		const error = new UserDoesNotExistError()
		const refreshTokenUseCase = {
			run: jest.fn().mockRejectedValue(error)
		} as unknown as AuthRefreshTokenUseCase
		const addToDenylist = jest.fn().mockResolvedValue(undefined)
		const controller = new AuthRefreshTokenController({
			refreshTokenUseCase,
			tokenDenylistService: { addToDenylist } as unknown as TokenDenylistService
		})

		const req = {
			user: { sub: 'u1', employeeId: 'e1', roleId: '2', exp: Math.floor(Date.now() / 1000) + 1800 },
			cookies: { refreshToken: 'old-refresh-token' }
		} as unknown as Request
		const res = createMockResponse()
		const next = jest.fn() as NextFunction

		await controller.run(req, res, next)

		expect(next).toHaveBeenCalledWith(error)
		expect(addToDenylist).not.toHaveBeenCalled()
		expect(res.cookie).not.toHaveBeenCalled()
	})
})

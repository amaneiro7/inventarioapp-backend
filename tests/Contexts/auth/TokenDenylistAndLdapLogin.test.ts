import { createHash, randomUUID } from 'node:crypto'
import { sign } from 'jsonwebtoken'
import type { NextFunction, Request, Response } from 'express'
import { config } from '../../../src/Contexts/Shared/infrastructure/config'
import { AuthLogoutController } from '../../../src/apps/controllers/auth/auth.logout.controller'
import { JWT_ALGORITHM, JWT_ISSUER } from '../../../src/Contexts/Auth/domain/service/GenerateToken'
import { TokenDenylistService } from '../../../src/Contexts/Auth/domain/service/TokenDenylistService'
import { UserLoginLdap } from '../../../src/Contexts/Auth/application/UserLoginLdap'
import { InvalidCredentialsError } from '../../../src/Contexts/Auth/domain/error/InvalidCredentialsError'
import { UserStatusEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserStatus'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import { PORTAL_ROLE_ID } from '../../../src/Contexts/User/Role/domain/RoleOptions'
import { EmployeeTypesEnum } from '../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeType'
import { type CacheRepository } from '../../../src/Contexts/Shared/domain/CacheRepository'
import { type UserRepository } from '../../../src/Contexts/User/user/domain/Repository/UserRepository'
import { type EmployeeRepository } from '../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type SettingsFinder } from '../../../src/Contexts/AppSettings/application/SettingsFinder'
import { type IActiveDirectoryService } from '../../../src/Contexts/Auth/domain/repository/IActiveDirectoryService'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'

describe('TokenDenylistService & UserLoginLdap', () => {
	it('TokenDenylistService stores SHA-256 hashed keys and skips non-positive TTL', async () => {
		const store = new Map<string, string>()
		const cacheRepository = {
			get: jest.fn(async (key: string) => store.get(key) ?? null),
			set: jest.fn(async (key: string, value: string) => {
				store.set(key, value)
			}),
			del: jest.fn(),
			delByPattern: jest.fn()
		} as unknown as jest.Mocked<CacheRepository>

		const service = new TokenDenylistService({ cacheRepository })
		const rawJwt = 'header.payload.signature-secret-token'
		const expectedHash = createHash('sha256').update(rawJwt).digest('hex')

		await service.addToDenylist(rawJwt, 0)
		await service.addToDenylist(rawJwt, -10)
		expect(cacheRepository.set).not.toHaveBeenCalled()

		await service.addToDenylist(rawJwt, 120)
		expect(cacheRepository.set).toHaveBeenCalledWith(`denylist:${expectedHash}`, 'true', 120)
		expect(store.has(`denylist:${rawJwt}`)).toBe(false)
		expect(await service.isDenylisted(rawJwt)).toBe(true)
	})

	it('UserLoginLdap rejects SUSPENDED user, auto-unlocks expired LOCKED user, and publishes events', async () => {
		const employeeId = randomUUID()
		const userId = randomUUID()
		const employee = {
			id: employeeId,
			name: 'Ana',
			lastName: 'Gomez',
			userName: 'agomez',
			email: 'agomez@corp.test',
			type: EmployeeTypesEnum.REGULAR,
			isStillWorking: true,
			employeeCode: 3001,
			nationality: 'V',
			cedula: 11223344,
			locationId: null,
			unidadId: null,
			cargoId: null,
			extension: [],
			phone: [],
			version: 0
		}
		const baseUser = {
			id: userId,
			employeeId,
			roleId: '2',
			password: '$2b$10$hashedpasswordvalue123456789012345678901234567890123456',
			status: UserStatusEnum.ACTIVE,
			passwordChangeAt: new Date(),
			passwordNeverExpires: true,
			lastLoginAt: null,
			lastLoginIp: null,
			failedAttemps: 0,
			lockoutUntil: null,
			passwordHistory: [],
			role: { id: 2, name: 'Estandar' },
			employee
		}

		const employeeRepository = {
			findByUserName: jest.fn().mockResolvedValue(employee),
			findByEmail: jest.fn()
		} as unknown as jest.Mocked<EmployeeRepository>
		const userRepository = {
			searchByEmployeeId: jest.fn(),
			save: jest.fn().mockResolvedValue(baseUser)
		} as unknown as jest.Mocked<UserRepository>
		const settingsFinder = {
			findAsArray: jest.fn().mockResolvedValue(['corp.test'])
		} as unknown as jest.Mocked<SettingsFinder>
		const activeDirectoryService = {
			authenticate: jest.fn().mockResolvedValue({ userName: 'agomez' })
		} as unknown as jest.Mocked<IActiveDirectoryService>
		const eventBus = {
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		} as unknown as jest.Mocked<EventBus>

		const useCase = new UserLoginLdap({
			userRepository,
			employeeRepository,
			settingsFinder,
			activeDirectoryService,
			eventBus
		})

		userRepository.searchByEmployeeId.mockResolvedValueOnce({
			...baseUser,
			status: UserStatusEnum.SUSPENDED
		} as never)
		await expect(useCase.run({ userNameOrEmail: 'agomez', password: 'secret' })).rejects.toThrow(
			InvalidCredentialsError
		)
		expect(userRepository.save).not.toHaveBeenCalled()

		userRepository.searchByEmployeeId.mockResolvedValueOnce({
			...baseUser,
			status: UserStatusEnum.LOCKED,
			failedAttemps: 3,
			lockoutUntil: new Date(Date.now() - 60_000)
		} as never)
		const result = await useCase.run({ userNameOrEmail: 'agomez', password: 'secret', currentIp: '10.0.0.5' })
		expect(result.status).toBe(UserStatusEnum.ACTIVE)
		expect(result.failedAttemps).toBe(0)
		expect(result.lastLoginIp).toBe('10.0.0.5')
		expect(result.userType).toBe(UserTypeEnum.STAFF)
		expect(eventBus.publish).toHaveBeenCalledTimes(1)

		// SYSTEM accounts are blocked from LDAP login
		userRepository.searchByEmployeeId.mockResolvedValueOnce({
			...baseUser,
			userType: UserTypeEnum.SYSTEM
		} as never)
		await expect(useCase.run({ userNameOrEmail: 'agomez', password: 'secret' })).rejects.toThrow(
			InvalidCredentialsError
		)

		// First-time LDAP login provisions a real PORTAL user in users (JIT)
		userRepository.searchByEmployeeId.mockResolvedValueOnce(null)
		userRepository.save.mockImplementationOnce(async payload => ({
			...payload,
			role: { id: PORTAL_ROLE_ID, name: 'Portal' },
			employee
		}))
		const jitResult = await useCase.run({ userNameOrEmail: 'agomez', password: 'secret', currentIp: '10.0.0.9' })
		expect(jitResult.userType).toBe(UserTypeEnum.PORTAL)
		expect(jitResult.roleId).toBe(String(PORTAL_ROLE_ID))
		expect(jitResult.passwordNeverExpires).toBe(true)
		expect(userRepository.save).toHaveBeenLastCalledWith(
			expect.objectContaining({
				employeeId,
				roleId: String(PORTAL_ROLE_ID),
				userType: UserTypeEnum.PORTAL,
				status: UserStatusEnum.ACTIVE,
				passwordNeverExpires: true,
				lastLoginIp: '10.0.0.9'
			})
		)
	})
})

describe('AuthLogoutController', () => {
	function createMockResponse() {
		const res = {
			status: jest.fn().mockReturnThis(),
			clearCookie: jest.fn().mockReturnThis(),
			send: jest.fn().mockReturnThis()
		}
		return res as unknown as jest.Mocked<Response>
	}

	it('revokes valid Bearer accessToken and refreshToken cookie using remaining exp TTL and clears cookies with matching options', async () => {
		const addToDenylist = jest.fn().mockResolvedValue(undefined)
		const controller = new AuthLogoutController({
			tokenDenylistService: { addToDenylist } as unknown as TokenDenylistService
		})

		const accessToken = sign({ sub: 'u1', purpose: 'access' }, config.accessTokenSecret, {
			algorithm: JWT_ALGORITHM,
			issuer: JWT_ISSUER,
			expiresIn: 600
		})
		const refreshToken = sign({ sub: 'u1', purpose: 'refresh' }, config.refreshTokenSecret, {
			algorithm: JWT_ALGORITHM,
			issuer: JWT_ISSUER,
			expiresIn: 3600
		})

		const req = {
			headers: { authorization: `Bearer ${accessToken}` },
			cookies: { refreshToken }
		} as unknown as Request
		const res = createMockResponse()
		const next = jest.fn() as NextFunction

		await controller.run(req, res, next)

		expect(next).not.toHaveBeenCalled()
		expect(addToDenylist).toHaveBeenCalledTimes(2)
		expect(addToDenylist).toHaveBeenNthCalledWith(1, accessToken, expect.any(Number))
		const accessTtl = addToDenylist.mock.calls[0][1] as number
		expect(accessTtl).toBeGreaterThan(590)
		expect(accessTtl).toBeLessThanOrEqual(600)

		expect(addToDenylist).toHaveBeenNthCalledWith(2, refreshToken, expect.any(Number))
		const refreshTtl = addToDenylist.mock.calls[1][1] as number
		expect(refreshTtl).toBeGreaterThan(3590)
		expect(refreshTtl).toBeLessThanOrEqual(3600)

		const expectedCookieOpts = { httpOnly: true, secure: config.isProd, sameSite: 'strict' }
		expect(res.clearCookie).toHaveBeenCalledWith('refreshToken', expectedCookieOpts)
		expect(res.clearCookie).toHaveBeenCalledWith('accessToken', expectedCookieOpts)
		expect(res.status).toHaveBeenCalledWith(200)
		expect(res.send).toHaveBeenCalledWith({ message: 'Sesión cerrada exitosamente' })
	})

	it('ignores invalid, wrongly signed, or expired tokens without calling addToDenylist', async () => {
		const addToDenylist = jest.fn().mockResolvedValue(undefined)
		const controller = new AuthLogoutController({
			tokenDenylistService: { addToDenylist } as unknown as TokenDenylistService
		})

		const wrongIssuerToken = sign({ sub: 'u1', purpose: 'access' }, config.accessTokenSecret, {
			algorithm: JWT_ALGORITHM,
			issuer: 'UntrustedIssuer',
			expiresIn: 600
		})
		const expiredRefreshToken = sign(
			{ sub: 'u1', exp: Math.floor(Date.now() / 1000) - 60 },
			config.refreshTokenSecret,
			{ algorithm: JWT_ALGORITHM, issuer: JWT_ISSUER }
		)

		const req = {
			headers: { authorization: `Bearer ${wrongIssuerToken}` },
			cookies: { refreshToken: expiredRefreshToken }
		} as unknown as Request
		const res = createMockResponse()
		const next = jest.fn() as NextFunction

		await controller.run(req, res, next)

		expect(next).not.toHaveBeenCalled()
		expect(addToDenylist).not.toHaveBeenCalled()
		expect(res.status).toHaveBeenCalledWith(200)
		expect(res.clearCookie).toHaveBeenCalledWith('refreshToken', {
			httpOnly: true,
			secure: config.isProd,
			sameSite: 'strict'
		})
	})

	it('falls back to legacy accessToken cookie when Authorization header is absent', async () => {
		const addToDenylist = jest.fn().mockResolvedValue(undefined)
		const controller = new AuthLogoutController({
			tokenDenylistService: { addToDenylist } as unknown as TokenDenylistService
		})

		const legacyAccessToken = sign({ sub: 'u1', purpose: 'access' }, config.accessTokenSecret, {
			algorithm: JWT_ALGORITHM,
			issuer: JWT_ISSUER,
			expiresIn: 300
		})

		const req = {
			headers: {},
			cookies: { accessToken: legacyAccessToken }
		} as unknown as Request
		const res = createMockResponse()
		const next = jest.fn() as NextFunction

		await controller.run(req, res, next)

		expect(next).not.toHaveBeenCalled()
		expect(addToDenylist).toHaveBeenCalledTimes(1)
		expect(addToDenylist).toHaveBeenCalledWith(legacyAccessToken, expect.any(Number))
		expect(res.status).toHaveBeenCalledWith(200)
	})
})

describe('TokenDenylistService global user revocation & fail-closed (#5)', () => {
	it('revokes tokens issued at or before revokedAt and accepts newer tokens', async () => {
		const store = new Map<string, string>()
		const cacheRepository = {
			get: jest.fn(async (key: string) => store.get(key) ?? null),
			set: jest.fn(async (key: string, value: string) => {
				store.set(key, value)
			}),
			del: jest.fn(),
			delByPattern: jest.fn(),
			isReady: jest.fn(() => true)
		} as unknown as jest.Mocked<CacheRepository>

		const service = new TokenDenylistService({ cacheRepository })
		const nowSec = Math.floor(Date.now() / 1000)

		await service.revokeUserSessions('user-123')
		expect(store.has('denylist:user:user-123')).toBe(true)
		expect(await service.isUserSessionRevoked('user-123', nowSec - 10)).toBe(true)
		expect(await service.isUserSessionRevoked('user-123', undefined)).toBe(true)
		expect(await service.isUserSessionRevoked('user-123', nowSec + 5)).toBe(false)
		expect(await service.isUserSessionRevoked('other-user', nowSec - 10)).toBe(false)
	})

	it('respects failClosed flag when Redis is unavailable', async () => {
		const logger = { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() }
		const unavailableCache = {
			get: jest.fn().mockRejectedValue(new Error('Redis down')),
			set: jest.fn(),
			del: jest.fn(),
			delByPattern: jest.fn(),
			isReady: jest.fn(() => false)
		} as unknown as jest.Mocked<CacheRepository>

		const failClosedService = new TokenDenylistService(
			{
				cacheRepository: unavailableCache,
				logger
			},
			{ failClosed: true }
		)
		const failOpenService = new TokenDenylistService(
			{
				cacheRepository: unavailableCache,
				logger
			},
			{ failClosed: false }
		)

		expect(await failClosedService.isDenylisted('any-token')).toBe(true)
		expect(await failClosedService.isUserSessionRevoked('u1', Math.floor(Date.now() / 1000))).toBe(true)
		expect(await failOpenService.isDenylisted('any-token')).toBe(false)
		expect(await failOpenService.isUserSessionRevoked('u1', Math.floor(Date.now() / 1000))).toBe(false)
		expect(logger.error).toHaveBeenCalled()
	})
})

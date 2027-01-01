import type { NextFunction, Request, Response } from 'express'
import { decode } from 'jsonwebtoken'
import { isOriginAllowed } from '../../../src/apps/Middleware/cors'
import { buildCorsWhitelist } from '../../../src/apps/Middleware/whitelist'
import { internalAuthMiddleware } from '../../../src/apps/Middleware/internalAuthMiddleware'
import { generateAccessToken, JWT_ALGORITHM, JWT_ISSUER } from '../../../src/Contexts/Auth/domain/service/GenerateToken'
import { config, assertProductionSecrets } from '../../../src/Contexts/Shared/infrastructure/config'
import { SettingsFinder } from '../../../src/Contexts/AppSettings/application/SettingsFinder'
import { SettingsUpdaterBulk } from '../../../src/Contexts/AppSettings/application/SettingsUpdaterBulk'
import { Settings } from '../../../src/Contexts/AppSettings/domain/entity/Settings'
import { SettingsValue } from '../../../src/Contexts/AppSettings/domain/valueObject/SettingsValue'
import { SettingValueTypeError } from '../../../src/Contexts/AppSettings/domain/errors/SettingValueTypeError'
import { type SettingsPrimitives } from '../../../src/Contexts/AppSettings/domain/entity/Settings.dto'
import { type SettingsRepository } from '../../../src/Contexts/AppSettings/domain/repository/SettingsRepository'
import { CacheClearer } from '../../../src/Contexts/Shared/application/CacheClearer'
import { type CacheRepository } from '../../../src/Contexts/Shared/domain/CacheRepository'
import { RedisRepository } from '../../../src/Contexts/Shared/infrastructure/persistance/Redis/RedisRepository'
import { Criteria } from '../../../src/Contexts/Shared/domain/criteria/Criteria'
import { CriteriaFromUrlConverter } from '../../../src/Contexts/Shared/infrastructure/criteria/CriteriaFromUrlConverter'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { RestartMonitoringServices } from '../../../src/Contexts/Shared/application/event/RestartMonitoringServices'
import { AppSettingsUpdaterDomainEvent } from '../../../src/Contexts/AppSettings/domain/event/AppSettingsUpdaterDomainEvent'
import { AppSettingKeys } from '../../../src/Contexts/AppSettings/domain/entity/SettingsKeys'
import { DomainEventDeserializer } from '../../../src/Contexts/Shared/infrastructure/event/DomainEventDeserializer'
import { DomainEventSubscribers } from '../../../src/Contexts/Shared/infrastructure/event/DomainEventSubscribers'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'
import { type Logger } from '../../../src/Contexts/Shared/domain/Logger'

const makeLogger = (): jest.Mocked<Logger> => ({
	info: jest.fn(),
	error: jest.fn(),
	warn: jest.fn(),
	debug: jest.fn()
})

const makeSetting = (overrides: Partial<SettingsPrimitives> = {}): SettingsPrimitives => ({
	key: 'TEST_SETTING',
	value: '10',
	type: 'number',
	group: 'security',
	name: 'Test Setting',
	description: 'Test description',
	isEditable: true,
	isProtected: false,
	...overrides
})

describe('Bloque 6 Hardening (AppSettings + Shared)', () => {
	describe('#1 CORS origin validation', () => {
		it('should ignore empty entries and reject substring spoofing', () => {
			const allowed: (string | RegExp)[] = ['localhost', '10.0.12.106', 'srvdocker.corp.bnc.com', '']

			expect(isOriginAllowed(undefined, allowed, true)).toBe(true)
			expect(isOriginAllowed('http://localhost:5173', allowed, true)).toBe(true)
			expect(isOriginAllowed('https://srvdocker.corp.bnc.com', allowed, true)).toBe(true)
			expect(isOriginAllowed('https://evil-localhost.com', allowed, true)).toBe(false)
			expect(isOriginAllowed('https://attacker.com', allowed, true)).toBe(false)
			expect(isOriginAllowed('not-a-valid-url', allowed, true)).toBe(false)
		})

		it('should match full origin URLs exactly and allow devtunnels only outside production', () => {
			const allowed: (string | RegExp)[] = ['https://app.bnc.com']

			expect(isOriginAllowed('https://app.bnc.com', allowed, true)).toBe(true)
			expect(isOriginAllowed('http://app.bnc.com', allowed, true)).toBe(false)
			expect(isOriginAllowed('https://app.bnc.com.evil.test', allowed, true)).toBe(false)

			expect(isOriginAllowed('https://abc-3000.use.devtunnels.ms', allowed, false)).toBe(true)
			expect(isOriginAllowed('https://abc-3000.use.devtunnels.ms', allowed, true)).toBe(false)
			expect(isOriginAllowed('https://devtunnels.attacker.com', allowed, false)).toBe(false)
		})

		it('should exclude localhost and dev hosts from CORS whitelist in production (#6)', () => {
			const prodWhitelist = buildCorsWhitelist({
				isProd: true,
				corsAllowedOrigins: ['https://inventario.empresa.com'],
				serverHosts: ['srvdocker.corp.bnc.com']
			})
			expect(prodWhitelist).not.toContain('localhost')
			expect(prodWhitelist).not.toContain('127.0.0.1')
			expect(prodWhitelist).not.toContain('mandev')
			expect(prodWhitelist).toContain('https://inventario.empresa.com')

			const devWhitelist = buildCorsWhitelist({ isProd: false })
			expect(devWhitelist).toContain('localhost')
			expect(devWhitelist).toContain('127.0.0.1')
			expect(devWhitelist).toContain('mandev')
		})

		it('should sign JWT access tokens with HS256, issuer, and integer iat (#9)', () => {
			const token = generateAccessToken({
				id: 'user-1',
				employeeId: 'emp-1',
				roleId: '2',
				passwordChangeAt: new Date(),
				passwordNeverExpires: false,
				employee: { cargoId: null, unidadId: null } as never
			})
			const decoded = decode(token, { complete: true }) as {
				header: { alg: string }
				payload: { iss: string; iat: number; purpose: string }
			}
			expect(decoded.header.alg).toBe(JWT_ALGORITHM)
			expect(decoded.payload.iss).toBe(JWT_ISSUER)
			expect(Number.isInteger(decoded.payload.iat)).toBe(true)
			expect(decoded.payload.purpose).toBe('access')
		})
	})

	describe('#2 AppSettings protected masking and bulk update hardening', () => {
		it('should mask protected setting only when maskProtected is true', async () => {
			const settingsRepository = {
				search: jest.fn().mockResolvedValue(
					makeSetting({
						key: 'DEFAULT_PASSWORD_HASH',
						value: '$2b$10$secret',
						type: 'string',
						isProtected: true
					})
				),
				searchAll: jest.fn(),
				save: jest.fn(),
				saveMultiple: jest.fn()
			} as unknown as jest.Mocked<SettingsRepository>

			const finder = new SettingsFinder({ settingsRepository })

			expect(await finder.run({ key: 'DEFAULT_PASSWORD_HASH', maskProtected: true })).toEqual(
				expect.objectContaining({ key: 'DEFAULT_PASSWORD_HASH', value: '' })
			)
			expect(await finder.run({ key: 'DEFAULT_PASSWORD_HASH' })).toEqual(
				expect.objectContaining({ key: 'DEFAULT_PASSWORD_HASH', value: '$2b$10$secret' })
			)
		})

		it('should deduplicate bulk updates (last wins) and skip empty masked protected settings', async () => {
			const settingsRepository = {
				search: jest.fn().mockImplementation(async (key: string) => {
					if (key === 'PROTECTED_SECRET') {
						return makeSetting({ key, value: 'super-secret', type: 'string', isProtected: true })
					}
					if (key === 'LOCKOUT_UNTIL_MINUTES') {
						return makeSetting({ key, value: '15', type: 'number', isProtected: false })
					}
					return null
				}),
				searchAll: jest.fn(),
				save: jest.fn(),
				saveMultiple: jest.fn()
			} as unknown as jest.Mocked<SettingsRepository>
			const eventBus = { publish: jest.fn(), addSubscribers: jest.fn() } as unknown as jest.Mocked<EventBus>

			const updaterBulk = new SettingsUpdaterBulk({ settingsRepository, eventBus })
			await updaterBulk.run({
				settings: [
					{ key: 'LOCKOUT_UNTIL_MINUTES', value: '20' },
					{ key: 'PROTECTED_SECRET', value: '' },
					{ key: 'LOCKOUT_UNTIL_MINUTES', value: '45' }
				]
			})

			expect(settingsRepository.search).toHaveBeenCalledTimes(2)
			expect(settingsRepository.saveMultiple).toHaveBeenCalledWith([
				expect.objectContaining({ key: 'LOCKOUT_UNTIL_MINUTES', value: '45' })
			])
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
		})
	})

	describe('#3 CacheClearer denylist protection and Redis non-blocking SCAN', () => {
		it('should preserve denylist:* instead of calling flushall and reject explicit denylist pattern', async () => {
			const cacheRepository = {
				get: jest.fn(),
				set: jest.fn(),
				del: jest.fn(),
				delByPattern: jest.fn(),
				flushall: jest.fn(),
				close: jest.fn(),
				connect: jest.fn()
			} as unknown as jest.Mocked<CacheRepository>

			const clearer = new CacheClearer({ cacheRepository })

			await clearer.run()
			expect(cacheRepository.flushall).not.toHaveBeenCalled()
			expect(cacheRepository.delByPattern).toHaveBeenCalledWith('*', ['denylist:'])

			await clearer.run('devices:*')
			expect(cacheRepository.delByPattern).toHaveBeenCalledWith('devices:*', ['denylist:'])

			await expect(clearer.run('denylist:*')).rejects.toThrow(InvalidArgumentError)
		})

		it('should iterate Redis with scanIterator, skip excluded prefixes, unlink matches, and never call keys()', async () => {
			const logger = makeLogger()
			const redisRepo = new RedisRepository({ logger })
			const unlink = jest.fn().mockResolvedValue(2)
			const keys = jest.fn()
			async function* fakeScanIterator() {
				yield ['denylist:abc', 'devices:1', 'devices:2']
				yield ['denylist:def']
			}

			;(redisRepo as unknown as { client: Record<string, unknown> }).client = {
				scanIterator: jest.fn(() => fakeScanIterator()),
				unlink,
				del: jest.fn(),
				keys
			}

			await redisRepo.delByPattern('*', ['denylist:'])

			expect(keys).not.toHaveBeenCalled()
			expect(unlink).toHaveBeenCalledTimes(1)
			expect(unlink).toHaveBeenCalledWith(['devices:1', 'devices:2'])
		})
	})

	describe('#4 Production secrets guard and constant-time internalAuthMiddleware', () => {
		const validLongSecret = (prefix: string) => `${prefix}-${'x'.repeat(32)}`

		const buildValidProdSecrets = () => ({
			isProd: true,
			accessTokenSecret: validLongSecret('prod-access'),
			refreshTokenSecret: validLongSecret('prod-refresh'),
			signedCookie: validLongSecret('prod-cookie'),
			todoEncryptionKey: validLongSecret('prod-todo-key'),
			internalSharedSecret: validLongSecret('prod-internal'),
			postgres: { password: 'StrongPgPassword#2027' },
			redis: { password: 'StrongRedisPassword#2027' },
			rabbitmq: { password: 'StrongRabbitPassword#2027' }
		})

		it('should fail fast in production on default, short, or missing secrets and weak infra passwords', () => {
			expect(() =>
				assertProductionSecrets({
					...buildValidProdSecrets(),
					accessTokenSecret: 'access_token_scret'
				})
			).toThrow('ACCESS_TOKEN_SECRET')

			expect(() =>
				assertProductionSecrets({
					...buildValidProdSecrets(),
					refreshTokenSecret: 'too-short'
				})
			).toThrow('REFRESH_TOKEN_SECRET')

			expect(() =>
				assertProductionSecrets({
					...buildValidProdSecrets(),
					internalSharedSecret: undefined
				})
			).toThrow('INTERNAL_SHARED_SECRET')

			expect(() =>
				assertProductionSecrets({
					...buildValidProdSecrets(),
					postgres: { password: 'Man12345*' },
					redis: { password: '' },
					rabbitmq: { password: 'guest' }
				})
			).toThrow('POSTGRES_PASSWORD, REDIS_PASSWORD, RABBITMQ_PASSWORD')

			expect(() =>
				assertProductionSecrets({
					isProd: false,
					accessTokenSecret: 'short',
					refreshTokenSecret: '',
					signedCookie: '',
					todoEncryptionKey: '',
					internalSharedSecret: undefined,
					postgres: { password: '' },
					redis: { password: '' },
					rabbitmq: { password: '' }
				})
			).not.toThrow()

			expect(() => assertProductionSecrets(buildValidProdSecrets())).not.toThrow()
		})

		it('should not keep hardcoded corporate LDAP domain or known password defaults when env vars are unset', () => {
			expect(config.ldap.domain).toBe(process.env.LDAP_DOMAIN ?? '')
			expect(config.postgres.password).not.toBe('Man12345*')
			expect(config.redis.password).not.toBe('Man12345*')
			expect(config.accessTokenSecret).not.toBe('access_token_scret')
			expect(config.refreshTokenSecret).not.toBe('refresh_token_scret')
			expect(config.signedCookie).not.toBe('signed_cookie_secret')
			expect(config.todoEncryptionKey).not.toBe('inventario-todo-dev-encryption-key-change-in-prod')
			if (!process.env.SIGNED_COOKIE_SECRET?.trim()) {
				expect(config.signedCookie.length).toBeGreaterThanOrEqual(32)
			}
			expect(config.accessTokenSecret.length).toBeGreaterThanOrEqual(32)
			expect(config.refreshTokenSecret.length).toBeGreaterThanOrEqual(32)
			expect(config.todoEncryptionKey.length).toBeGreaterThanOrEqual(32)
		})

		it('should validate X-Internal-Key with timingSafeEqual safely across length mismatches', () => {
			const originalSecret = config.internalSharedSecret
			config.internalSharedSecret = 'super-secret-internal-key'

			try {
				const runMiddleware = (headerVal?: string) => {
					const req = { header: jest.fn(() => headerVal) } as unknown as Request
					const res = {} as Response
					const next = jest.fn() as NextFunction
					internalAuthMiddleware(req, res, next)
					return next
				}

				expect(runMiddleware('super-secret-internal-key')).toHaveBeenCalledWith()

				const wrongLenNext = runMiddleware('short')
				expect(wrongLenNext).toHaveBeenCalledWith(expect.any(ForbiddenError))

				const wrongValNext = runMiddleware('super-secret-internal-kex')
				expect(wrongValNext).toHaveBeenCalledWith(expect.any(ForbiddenError))
			} finally {
				config.internalSharedSecret = originalSecret
			}
		})
	})

	describe('#5 SettingsValue and Settings.validateValue', () => {
		it('should reject invalid numbers, booleans, days of week, and arrays', () => {
			expect(() => new SettingsValue('').asNumber()).toThrow()
			expect(() => new SettingsValue('   ').asNumber()).toThrow()
			expect(() => new SettingsValue('Infinity').asNumber()).toThrow()
			expect(new SettingsValue(' 42 ').asNumber()).toBe(42)

			expect(() => new SettingsValue('maybe').assertValidBoolean()).toThrow()
			expect(new SettingsValue('true').assertValidBoolean()).toBe(true)
			expect(new SettingsValue('0').assertValidBoolean()).toBe(false)

			expect(() => new SettingsValue('7').asDayOfWeek()).toThrow()
			expect(() => new SettingsValue('1.5').asDayOfWeek()).toThrow()
			expect(new SettingsValue('0').asDayOfWeek()).toBe(0)

			expect(new SettingsValue('[]').toStringArray()).toEqual([])
			expect(new SettingsValue('["a.com","b.com"]').toStringArray()).toEqual(['a.com', 'b.com'])
			expect(new SettingsValue("['a.com', 'b.com']").toStringArray()).toEqual(['a.com', 'b.com'])
			expect(new SettingsValue(JSON.stringify('["bnc.com.ve","bncenlinea.net"]')).toStringArray()).toEqual([
				'bnc.com.ve',
				'bncenlinea.net'
			])

			expect(() => Settings.fromPrimitives(makeSetting({ type: 'boolean', value: 'yes' }))).toThrow(
				SettingValueTypeError
			)
			expect(() => Settings.fromPrimitives(makeSetting({ type: 'dayOfWeek', value: '9' }))).toThrow(
				SettingValueTypeError
			)
			expect(() => Settings.fromPrimitives(makeSetting({ type: 'array', value: 'not-an-array' }))).toThrow(
				SettingValueTypeError
			)
		})
	})

	describe('#6 Criteria pagination and filters validation', () => {
		it('should reject invalid pageSize/pageNumber and non-array filters while preserving 0 convention', () => {
			expect(() => Criteria.fromPrimitives([], undefined, undefined, -5, 1)).toThrow(InvalidArgumentError)
			expect(() => Criteria.fromPrimitives([], undefined, undefined, 10, -1)).toThrow(InvalidArgumentError)
			expect(() => Criteria.fromPrimitives([], undefined, undefined, 10, 1.5)).toThrow(InvalidArgumentError)
			expect(() => Criteria.fromPrimitives([], undefined, undefined, Number.NaN, 1)).toThrow(InvalidArgumentError)

			const unpaginated = Criteria.fromPrimitives([], undefined, undefined, 0, 0)
			expect(unpaginated.pageSize).toBe(0)
			expect(unpaginated.pageNumber).toBe(0)

			const converter = new CriteriaFromUrlConverter()
			expect(() => converter.toCriteria({ query: { filters: 'invalid' } } as unknown as Request)).toThrow(
				InvalidArgumentError
			)
			expect(() =>
				converter.toCriteria({ query: { pageSize: 'abc', pageNumber: '1' } } as unknown as Request)
			).toThrow(InvalidArgumentError)

			const valid = converter.toCriteria({ query: { pageSize: '20', pageNumber: '2' } } as unknown as Request)
			expect(valid.pageSize).toBe(20)
			expect(valid.pageNumber).toBe(2)
		})
	})

	describe('#7 RestartMonitoringServices event handling', () => {
		it('should restart monitoring loop on DISABLE_TIME_CHECKS and handle ENABLED changes', async () => {
			const deviceMonitoringService = {
				startMonitoringLoop: jest.fn().mockResolvedValue(undefined),
				stopMonitoringLoop: jest.fn().mockResolvedValue(undefined),
				restartMonitoringLoop: jest.fn().mockResolvedValue(undefined)
			}
			const locationMonitoringService = {
				startMonitoringLoop: jest.fn().mockResolvedValue(undefined),
				stopMonitoringLoop: jest.fn().mockResolvedValue(undefined),
				restartMonitoringLoop: jest.fn().mockResolvedValue(undefined)
			}
			const subscriber = new RestartMonitoringServices({
				deviceMonitoringService: deviceMonitoringService as never,
				locationMonitoringService: locationMonitoringService as never,
				logger: makeLogger(),
				settingsFinder: { findAsBoolean: jest.fn().mockResolvedValue(false) } as never
			})

			await subscriber.on(
				new AppSettingsUpdaterDomainEvent({
					aggregateId: AppSettingKeys.DEVICE_MONITORING.DISABLE_TIME_CHECKS,
					key: AppSettingKeys.DEVICE_MONITORING.DISABLE_TIME_CHECKS,
					value: 'true'
				})
			)
			expect(deviceMonitoringService.restartMonitoringLoop).toHaveBeenCalledWith({ showLogs: false })

			await subscriber.on(
				new AppSettingsUpdaterDomainEvent({
					aggregateId: AppSettingKeys.LOCATION_MONITORING.ENABLED,
					key: AppSettingKeys.LOCATION_MONITORING.ENABLED,
					value: 'true'
				})
			)
			expect(locationMonitoringService.startMonitoringLoop).toHaveBeenCalledWith({ showLogs: false })

			await subscriber.on(
				new AppSettingsUpdaterDomainEvent({
					aggregateId: AppSettingKeys.LOCATION_MONITORING.ENABLED,
					key: AppSettingKeys.LOCATION_MONITORING.ENABLED,
					value: 'false'
				})
			)
			expect(locationMonitoringService.stopMonitoringLoop).toHaveBeenCalledTimes(1)
		})
	})

	describe('#8 DomainEventDeserializer typo cleanup', () => {
		it('should deserialize valid data payload and reject legacy dadta typo', () => {
			const subscribers = new DomainEventSubscribers([
				{
					on: jest.fn(),
					subscribedTo: () => [AppSettingsUpdaterDomainEvent]
				}
			])
			const deserializer = DomainEventDeserializer.configure(subscribers)

			const validPayload = JSON.stringify({
				data: {
					id: 'evt-1',
					type: AppSettingsUpdaterDomainEvent.EVENT_NAME,
					occurred_on: new Date().toISOString(),
					aggregateId: 'LOCKOUT_UNTIL_MINUTES',
					attributes: { key: 'LOCKOUT_UNTIL_MINUTES', value: '30' }
				}
			})
			expect(deserializer.deserialize(validPayload)).toBeInstanceOf(AppSettingsUpdaterDomainEvent)

			const typoPayload = JSON.stringify({
				dadta: {
					id: 'evt-2',
					type: AppSettingsUpdaterDomainEvent.EVENT_NAME,
					occurred_on: new Date().toISOString(),
					aggregateId: 'LOCKOUT_UNTIL_MINUTES',
					attributes: { key: 'LOCKOUT_UNTIL_MINUTES', value: '30' }
				}
			})
			expect(() => deserializer.deserialize(typoPayload)).toThrow("missing 'data' property")
		})
	})
})

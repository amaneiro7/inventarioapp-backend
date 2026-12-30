import { config } from '../../../src/Contexts/Shared/infrastructure/config'
import { MockActiveDirectoryService } from '../../../src/Contexts/Auth/infrastructure/activeDirectory/MockAcriveDirectoryService'
import {
	LdapActiveDirectoryService,
	type ILdapClient
} from '../../../src/Contexts/Auth/infrastructure/activeDirectory/LdapActiveDirectoryService'
import { type Logger } from '../../../src/Contexts/Shared/domain/Logger'

describe('ActiveDirectory Services (Mock guard & LDAP startup check)', () => {
	const createLogger = (): jest.Mocked<Logger> => ({
		info: jest.fn(),
		error: jest.fn(),
		debug: jest.fn()
	})

	afterEach(() => {
		config.isProd = false
	})

	it('MockActiveDirectoryService should reject authentication in production', async () => {
		config.isProd = true
		const logger = createLogger()
		const mockService = new MockActiveDirectoryService({ logger })

		const result = await mockService.authenticate('amaneiro', 'Dev12345.')

		expect(result).toBeNull()
		expect(logger.error).toHaveBeenCalledTimes(1)
	})

	it('LdapActiveDirectoryService.checkConnection should log success when service bind succeeds', async () => {
		const logger = createLogger()
		const fakeClient: ILdapClient = {
			bind: jest.fn().mockResolvedValue(undefined),
			search: jest.fn(),
			unbind: jest.fn().mockResolvedValue(undefined)
		}

		const service = new LdapActiveDirectoryService({
			logger,
			ldapConfig: {
				...config.ldap,
				url: 'ldap://dc01.corp.bnc.com:389',
				bindDn: 'CN=svc,DC=corp,DC=bnc,DC=com',
				bindPassword: 'secret'
			},
			clientFactory: () => fakeClient
		})

		const ok = await service.checkConnection()

		expect(ok).toBe(true)
		expect(fakeClient.bind).toHaveBeenCalledWith('CN=svc,DC=corp,DC=bnc,DC=com', 'secret')
		expect(logger.info).toHaveBeenCalledWith(expect.stringContaining('Conexión exitosa con Active Directory'))
	})

	it('LdapActiveDirectoryService.checkConnection should log error and return false on connection failure', async () => {
		const logger = createLogger()
		const fakeClient: ILdapClient = {
			bind: jest.fn(),
			search: jest.fn().mockRejectedValue(new Error('ECONNREFUSED')),
			unbind: jest.fn().mockResolvedValue(undefined)
		}

		const service = new LdapActiveDirectoryService({
			logger,
			ldapConfig: {
				...config.ldap,
				url: 'ldap://dc01.corp.bnc.com:389',
				bindDn: '',
				bindPassword: ''
			},
			clientFactory: () => fakeClient
		})

		const ok = await service.checkConnection()

		expect(ok).toBe(false)
		expect(logger.error).toHaveBeenCalledWith(expect.stringContaining('ECONNREFUSED'))
	})
})

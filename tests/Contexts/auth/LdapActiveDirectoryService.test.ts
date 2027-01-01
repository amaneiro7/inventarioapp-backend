import { InvalidCredentialsError as LdapInvalidCredentialsError, type Entry } from 'ldapts'
import { config } from '../../../src/Contexts/Shared/infrastructure/config'
import {
	escapeLdapFilterValue,
	LdapActiveDirectoryService,
	type ILdapClient
} from '../../../src/Contexts/Auth/infrastructure/activeDirectory/LdapActiveDirectoryService'
import type { Logger } from '../../../src/Contexts/Shared/domain/Logger'

const baseLdapConfig = {
	useRealLdap: true,
	url: 'ldap://127.0.0.1:3890',
	baseDn: 'ou=people,dc=corp,dc=bnc,dc=com',
	domain: 'corp.bnc.com',
	bindDn: 'uid=admin,ou=people,dc=corp,dc=bnc,dc=com',
	bindPassword: 'AdminPassword123',
	searchFilter: '(|(uid={{username}})(mail={{username}}))',
	tlsRejectUnauthorized: true,
	timeoutMs: 5000
}

function createMockClient(): jest.Mocked<ILdapClient> {
	return {
		bind: jest.fn().mockResolvedValue(undefined),
		search: jest.fn().mockResolvedValue({ searchEntries: [] }),
		unbind: jest.fn().mockResolvedValue(undefined)
	}
}

function createMockLogger(): jest.Mocked<Logger> {
	return {
		debug: jest.fn(),
		error: jest.fn(),
		info: jest.fn()
	}
}

describe('LdapActiveDirectoryService', () => {
	it('escapes RFC 4515 special characters in LDAP filters', () => {
		expect(escapeLdapFilterValue('a\\b*c(d)e\0f')).toBe('a\\5cb\\2ac\\28d\\29e\\00f')
	})

	it('returns null without creating a client when username or password is empty', async () => {
		const clientFactory = jest.fn()
		const service = new LdapActiveDirectoryService({ ldapConfig: baseLdapConfig, clientFactory })

		await expect(service.authenticate('   ', 'secret')).resolves.toBeNull()
		await expect(service.authenticate('jdoe', '')).resolves.toBeNull()
		expect(clientFactory).not.toHaveBeenCalled()
	})

	it('authenticates via Bind-and-Search (LLDAP) with escaped filter and unbinds', async () => {
		const mockClient = createMockClient()
		const entry: Entry = {
			dn: 'uid=jdoe,ou=people,dc=corp,dc=bnc,dc=com',
			uid: 'jdoe',
			displayName: 'John Doe',
			mail: 'jdoe@corp.bnc.com',
			memberOf: ['cn=portal,ou=groups,dc=corp,dc=bnc,dc=com']
		}
		mockClient.search.mockResolvedValueOnce({ searchEntries: [entry] })

		const clientFactory = jest.fn().mockReturnValue(mockClient)
		const service = new LdapActiveDirectoryService({ ldapConfig: baseLdapConfig, clientFactory })

		const result = await service.authenticate('JDOE*', 'UserPass123')

		expect(mockClient.bind).toHaveBeenNthCalledWith(1, baseLdapConfig.bindDn, baseLdapConfig.bindPassword)
		expect(mockClient.search).toHaveBeenCalledWith(baseLdapConfig.baseDn, {
			scope: 'sub',
			filter: '(|(uid=jdoe\\2a)(mail=jdoe\\2a))',
			sizeLimit: 2,
			attributes: ['dn', 'uid', 'sAMAccountName', 'cn', 'displayName', 'mail', 'memberOf']
		})
		expect(mockClient.bind).toHaveBeenNthCalledWith(2, entry.dn, 'UserPass123')
		expect(mockClient.unbind).toHaveBeenCalledTimes(1)
		expect(result).toEqual({
			userName: 'jdoe',
			displayName: 'John Doe',
			email: 'jdoe@corp.bnc.com',
			memberOf: ['cn=portal,ou=groups,dc=corp,dc=bnc,dc=com']
		})
	})

	it('returns null in Bind-and-Search when user is not found or user bind fails with code 49', async () => {
		const mockClientNotFound = createMockClient()
		mockClientNotFound.search.mockResolvedValueOnce({ searchEntries: [] })
		const serviceNotFound = new LdapActiveDirectoryService({
			ldapConfig: baseLdapConfig,
			clientFactory: () => mockClientNotFound
		})

		await expect(serviceNotFound.authenticate('ghost', 'pass')).resolves.toBeNull()
		expect(mockClientNotFound.bind).toHaveBeenCalledTimes(1)
		expect(mockClientNotFound.unbind).toHaveBeenCalledTimes(1)

		const mockClientBadPass = createMockClient()
		mockClientBadPass.search.mockResolvedValueOnce({
			searchEntries: [{ dn: 'uid=jdoe,ou=people,dc=corp,dc=bnc,dc=com', uid: 'jdoe' }]
		})
		mockClientBadPass.bind
			.mockResolvedValueOnce(undefined)
			.mockRejectedValueOnce(new LdapInvalidCredentialsError('Invalid credentials'))
		const serviceBadPass = new LdapActiveDirectoryService({
			ldapConfig: baseLdapConfig,
			clientFactory: () => mockClientBadPass
		})

		await expect(serviceBadPass.authenticate('jdoe', 'wrong')).resolves.toBeNull()
		expect(mockClientBadPass.unbind).toHaveBeenCalledTimes(1)
	})

	it('authenticates via Direct UPN Bind (AD without service account) and enriches attributes', async () => {
		const mockClient = createMockClient()
		mockClient.search.mockResolvedValueOnce({
			searchEntries: [
				{
					dn: 'CN=Jane,DC=corp,DC=bnc,DC=com',
					sAMAccountName: 'jroe',
					cn: 'Jane Roe',
					mail: 'jroe@corp.bnc.com'
				}
			]
		})
		const directConfig = {
			...baseLdapConfig,
			url: 'ldaps://dc01.corp.bnc.com:636',
			bindDn: '',
			bindPassword: '',
			tlsRejectUnauthorized: false
		}
		const clientFactory = jest.fn().mockReturnValue(mockClient)
		const service = new LdapActiveDirectoryService({ ldapConfig: directConfig, clientFactory })

		const result = await service.authenticate('jroe', 'AdPass123')

		expect(clientFactory).toHaveBeenCalledWith(
			expect.objectContaining({
				url: 'ldaps://dc01.corp.bnc.com:636',
				tlsOptions: { rejectUnauthorized: false }
			})
		)
		expect(mockClient.bind).toHaveBeenCalledWith('jroe@corp.bnc.com', 'AdPass123')
		expect(mockClient.unbind).toHaveBeenCalledTimes(1)
		expect(result).toEqual({
			userName: 'jroe',
			displayName: 'Jane Roe',
			email: 'jroe@corp.bnc.com'
		})
	})

	it('logs without password and rethrows technical/network errors', async () => {
		const mockClient = createMockClient()
		const networkError = new Error('connect ECONNREFUSED 127.0.0.1:3890')
		mockClient.bind.mockRejectedValueOnce(networkError)
		const logger = createMockLogger()
		const service = new LdapActiveDirectoryService({
			ldapConfig: baseLdapConfig,
			logger,
			clientFactory: () => mockClient
		})

		await expect(service.authenticate('jdoe', 'SuperSecretPassword!')).rejects.toThrow(networkError)
		expect(logger.error).toHaveBeenCalledTimes(1)
		const loggedMessage = String(logger.error.mock.calls[0][0])
		expect(loggedMessage).toContain('ECONNREFUSED')
		expect(loggedMessage).not.toContain('SuperSecretPassword!')
		expect(mockClient.unbind).toHaveBeenCalledTimes(1)
	})

	it('includes uid alongside AD attributes in the default LDAP search filter', () => {
		expect(config.ldap.searchFilter).toContain('(uid={{username}})')
		expect(config.ldap.searchFilter).toContain('(sAMAccountName={{username}})')
		expect(config.ldap.searchFilter).toContain('(userPrincipalName={{username}})')
		expect(config.ldap.searchFilter).toContain('(mail={{username}})')
	})
})

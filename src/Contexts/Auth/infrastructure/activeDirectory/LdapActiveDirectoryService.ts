import {
	Client,
	InvalidCredentialsError as LdapInvalidCredentialsError,
	type ClientOptions,
	type Entry,
	type SearchOptions
} from 'ldapts'
import { config } from '../../../Shared/infrastructure/config'
import type { Logger } from '../../../Shared/domain/Logger'
import type { ActiveDirectoryUser, IActiveDirectoryService } from '../../domain/repository/IActiveDirectoryService'

type LdapConfig = typeof config.ldap

export interface ILdapClient {
	bind(dn: string, password: string): Promise<void>
	search(baseDN: string, options?: SearchOptions): Promise<{ searchEntries: Entry[] }>
	unbind(): Promise<void>
}

export function escapeLdapFilterValue(value: string): string {
	return value
		.replace(/\\/g, '\\5c')
		.replace(/\*/g, '\\2a')
		.replace(/\(/g, '\\28')
		.replace(/\)/g, '\\29')
		.replace(/\0/g, '\\00')
}

function getFirstStringAttribute(entry: Entry, attributeNames: string[]): string | undefined {
	for (const attr of attributeNames) {
		const raw = entry[attr]
		if (typeof raw === 'string' && raw.trim().length > 0) {
			return raw.trim()
		}
		if (Buffer.isBuffer(raw)) {
			const decoded = raw.toString('utf8').trim()
			if (decoded.length > 0) {
				return decoded
			}
		}
		if (Array.isArray(raw)) {
			for (const item of raw) {
				if (typeof item === 'string' && item.trim().length > 0) {
					return item.trim()
				}
				if (Buffer.isBuffer(item)) {
					const decoded = item.toString('utf8').trim()
					if (decoded.length > 0) {
						return decoded
					}
				}
			}
		}
	}
	return undefined
}

function getStringArrayAttribute(entry: Entry, attributeName: string): string[] | undefined {
	const raw = entry[attributeName]
	if (!raw) {
		return undefined
	}
	if (typeof raw === 'string') {
		return raw.trim().length > 0 ? [raw.trim()] : undefined
	}
	if (Buffer.isBuffer(raw)) {
		const decoded = raw.toString('utf8').trim()
		return decoded.length > 0 ? [decoded] : undefined
	}
	if (Array.isArray(raw)) {
		const values = raw
			.map(item =>
				typeof item === 'string' ? item.trim() : Buffer.isBuffer(item) ? item.toString('utf8').trim() : ''
			)
			.filter(Boolean)
		return values.length > 0 ? values : undefined
	}
	return undefined
}

function isLdapInvalidCredentialsError(error: unknown): boolean {
	if (error instanceof LdapInvalidCredentialsError) {
		return true
	}
	if (typeof error === 'object' && error !== null) {
		const candidate = error as { code?: number; name?: string }
		return candidate.code === 49 || candidate.name === 'InvalidCredentialsError'
	}
	return false
}

const DEFAULT_ATTRIBUTES = ['dn', 'uid', 'sAMAccountName', 'cn', 'displayName', 'mail', 'memberOf']

export class LdapActiveDirectoryService implements IActiveDirectoryService {
	private readonly logger?: Logger
	private readonly ldapConfig: LdapConfig
	private readonly clientFactory: (options: ClientOptions) => ILdapClient

	constructor({
		logger,
		ldapConfig = config.ldap,
		clientFactory = options => new Client(options)
	}: {
		logger?: Logger
		ldapConfig?: LdapConfig
		clientFactory?: (options: ClientOptions) => ILdapClient
	} = {}) {
		this.logger = logger
		this.ldapConfig = ldapConfig
		this.clientFactory = clientFactory
	}

	async checkConnection(): Promise<boolean> {
		if (!this.ldapConfig.url) {
			this.logger?.error(
				'[LdapActiveDirectoryService] LDAP_URL no está configurado; no se puede verificar conexión.'
			)
			return false
		}

		const client = this.clientFactory(this.buildClientOptions())
		try {
			if (this.ldapConfig.bindDn && this.ldapConfig.bindPassword) {
				await client.bind(this.ldapConfig.bindDn, this.ldapConfig.bindPassword)
			} else {
				await client.search('', { scope: 'base', filter: '(objectClass=*)', sizeLimit: 1 })
			}
			this.logger?.info(
				`[LdapActiveDirectoryService] Conexión exitosa con Active Directory (${this.ldapConfig.url}).`
			)
			return true
		} catch (error) {
			const safeMessage = error instanceof Error ? error.message : String(error)
			this.logger?.error(
				`[LdapActiveDirectoryService] No se pudo conectar con Active Directory (${this.ldapConfig.url}): ${safeMessage}`
			)
			return false
		} finally {
			await client.unbind().catch(() => undefined)
		}
	}

	private buildClientOptions(): ClientOptions {
		return {
			url: this.ldapConfig.url,
			timeout: this.ldapConfig.timeoutMs,
			connectTimeout: this.ldapConfig.timeoutMs,
			...(this.ldapConfig.url.toLowerCase().startsWith('ldaps://')
				? { tlsOptions: { rejectUnauthorized: this.ldapConfig.tlsRejectUnauthorized } }
				: {})
		}
	}

	async authenticate(username: string, password: string): Promise<ActiveDirectoryUser | null> {
		const cleanUser = username.trim().toLowerCase()
		if (!cleanUser || !password) {
			return null
		}

		if (!this.ldapConfig.url) {
			throw new Error('LDAP_URL no está configurado en las variables de entorno.')
		}

		const client = this.clientFactory(this.buildClientOptions())
		try {
			if (this.ldapConfig.bindDn && this.ldapConfig.bindPassword) {
				return await this.authenticateWithServiceBind(client, cleanUser, password)
			}
			return await this.authenticateWithDirectUpnBind(client, cleanUser, password)
		} catch (error) {
			if (isLdapInvalidCredentialsError(error)) {
				return null
			}
			const safeMessage = error instanceof Error ? error.message : String(error)
			this.logger?.error(`[LdapActiveDirectoryService] Error autenticando usuario '${cleanUser}': ${safeMessage}`)
			throw error
		} finally {
			await client.unbind().catch(() => undefined)
		}
	}

	private buildUserFilter(cleanUser: string): string {
		const escaped = escapeLdapFilterValue(cleanUser)
		return this.ldapConfig.searchFilter.replace(/\{\{username\}\}/g, escaped)
	}

	private mapEntryToUser(entry: Entry, fallbackUserName: string, fallbackEmail?: string): ActiveDirectoryUser {
		const userName = getFirstStringAttribute(entry, ['sAMAccountName', 'uid']) ?? fallbackUserName
		const displayName = getFirstStringAttribute(entry, ['displayName', 'cn'])
		const email = getFirstStringAttribute(entry, ['mail']) ?? fallbackEmail
		const memberOf = getStringArrayAttribute(entry, 'memberOf')

		return {
			userName,
			...(displayName ? { displayName } : {}),
			...(email ? { email } : {}),
			...(memberOf ? { memberOf } : {})
		}
	}

	private async authenticateWithServiceBind(
		client: ILdapClient,
		cleanUser: string,
		password: string
	): Promise<ActiveDirectoryUser | null> {
		if (!this.ldapConfig.baseDn) {
			throw new Error('LDAP_BASE_DN es requerido cuando se utiliza LDAP_BIND_DN.')
		}

		await client.bind(this.ldapConfig.bindDn, this.ldapConfig.bindPassword)

		const filter = this.buildUserFilter(cleanUser)
		const { searchEntries } = await client.search(this.ldapConfig.baseDn, {
			scope: 'sub',
			filter,
			sizeLimit: 2,
			attributes: DEFAULT_ATTRIBUTES
		})

		if (searchEntries.length !== 1) {
			return null
		}

		const entry = searchEntries[0]
		if (!entry.dn) {
			return null
		}

		await client.bind(entry.dn, password)
		const fallbackUserName = cleanUser.split('@')[0]
		const fallbackEmail = cleanUser.includes('@') ? cleanUser : undefined
		return this.mapEntryToUser(entry, fallbackUserName, fallbackEmail)
	}

	private async authenticateWithDirectUpnBind(
		client: ILdapClient,
		cleanUser: string,
		password: string
	): Promise<ActiveDirectoryUser> {
		const bindPrincipal = cleanUser.includes('@') ? cleanUser : `${cleanUser}@${this.ldapConfig.domain}`
		await client.bind(bindPrincipal, password)

		const fallbackUserName = cleanUser.split('@')[0]
		const fallbackEmail = bindPrincipal

		if (this.ldapConfig.baseDn) {
			try {
				const { searchEntries } = await client.search(this.ldapConfig.baseDn, {
					scope: 'sub',
					filter: this.buildUserFilter(cleanUser),
					sizeLimit: 2,
					attributes: DEFAULT_ATTRIBUTES
				})
				if (searchEntries.length === 1) {
					return this.mapEntryToUser(searchEntries[0], fallbackUserName, fallbackEmail)
				}
			} catch (error) {
				const safeMessage = error instanceof Error ? error.message : String(error)
				this.logger?.debug(
					`[LdapActiveDirectoryService] No se pudieron enriquecer atributos para '${cleanUser}': ${safeMessage}`
				)
			}
		}

		return {
			userName: fallbackUserName,
			email: fallbackEmail
		}
	}
}

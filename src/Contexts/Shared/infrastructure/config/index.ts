// import 'dotenv/config'
import { randomBytes } from 'node:crypto'
import dotenv from 'dotenv'

const envs: Record<string, string> = {
	production: '.env.prod',
	development: '.env.development',
	e2e: '.env.e2e'
}

const { NODE_ENV: env = 'development' } = process.env
const isProd = env === 'production'

const options = {
	path: envs[env],
	quiet: env === 'test'
}
dotenv.config(options)

function resolveSecret(envValue: string | undefined): string {
	const trimmed = envValue?.trim()
	if (trimmed) {
		return trimmed
	}
	return isProd ? '' : randomBytes(32).toString('hex')
}

const {
	PORT: port = '3000',
	CORS_ALLOWED_ORIGINS: corsAllowedOrigins = '',
	TRUST_PROXY: trustProxy = '1',
	POSTGRES_USER: postgresUser = 'postgres',
	POSTGRES_PASSWORD: postgresPassword = '',
	POSTGRES_HOST: postgresHost = 'localhost',
	POSTGRES_PORT: postgresPort = 5432,
	POSTGRES_DB: postgresDBName = 'inventoryApp',
	POSTGRES_SSL: postgresSSL = false,
	REDIS_HOST: redisHost = 'localhost',
	REDIS_PORT: redisPort = 6379,
	REDIS_PASSWORD: redisPassword = '',
	RABBITMQ_HOST: rabbitmqHost = 'localhost',
	RABBITMQ_PORT: rabbitmqPort = 5672,
	RABBITMQ_USER: rabbitmqUser = '',
	RABBITMQ_PASSWORD: rabbitmqPassword = '',
	RABBITMQ_SECURE: rabbitmqSecure = false,
	RABBITMQ_VHOST: rabbitmqVhost = '/',
	RABBITMQ_EXCHANGE: rabbitmqExchange = 'inventoryapp-events',
	MONGO_URL: mongoUrl,
	MONGO_HOST: mongoHost = '127.0.0.1',
	MONGO_USER: mongoUser = 'root',
	MONGO_PASSWORD: mongoPassword = '',
	MONGO_PORT: mongoPort = 27017,
	MONGO_DB: mongoDB = 'dev',
	MONGO_FAILOVER_ENABLED: mongoFailoverEnabled = 'true',
	INTERNAL_SHARED_SECRET: internalSharedSecret,
	SIGNED_COOKIE_SECRET: signedCookieRaw,
	ACCESS_TOKEN_SECRET: accessTokenSecretRaw,
	ACCESS_TOKEN_EXPIRES_IN: accessTokenExpiresIn = '15',
	REFRESH_TOKEN_EXPIRES_IN: refreshTokenExpiresIn = '30',
	REFRESH_TOKEN_SECRET: refreshTokenSecretRaw,
	SMTP_EMAIL: smtpEmail = '',
	SMTP_PASSWORD: smtpPassword = '',
	SMTP_HOST: smtpHost = '',
	SMTP_PORT: smtpPort = '587',
	SMTP_SECURE: smtpSecure = 'false',
	MAIL_NOTIFICATIONS_ENABLED: mailNotificationsEnabled = 'false',
	TODO_ENCRYPTION_KEY: todoEncryptionKeyRaw,
	USE_REAL_LDAP: useRealLdap = 'false',
	LDAP_URL: ldapUrl = '',
	LDAP_BASE_DN: ldapBaseDn = '',
	LDAP_DOMAIN: ldapDomain = '',
	LDAP_BIND_DN: ldapBindDn = '',
	LDAP_BIND_PASSWORD: ldapBindPassword = '',
	LDAP_SEARCH_FILTER:
		ldapSearchFilter = '(|(uid={{username}})(sAMAccountName={{username}})(userPrincipalName={{username}})(mail={{username}}))',
	LDAP_TLS_REJECT_UNAUTHORIZED: ldapTlsRejectUnauthorized = 'true',
	LDAP_TIMEOUT_MS: ldapTimeoutMs = '5000',
	UPLOAD_DIR: uploadDir = 'uploads',
	REQUIRE_OPTIMISTIC_VERSION: requireOptimisticVersion = 'true',
	TICKET_SLA_JOB_ENABLED: ticketSlaJobEnabled = 'true',
	TICKET_SLA_JOB_INTERVAL_MS: ticketSlaJobIntervalMs = '300000',
	ENABLE_SWAGGER: enableSwaggerRaw,
	PUBLIC_SIGNATURE_CLIENT_ID: publicSignatureClientId = 'corporate-signature-widget',
	PUBLIC_SIGNATURE_RESTRICT_PRIVATE_NETWORK: publicSignatureRestrictPrivateNetwork = 'true',
	PUBLIC_SIGNATURE_STRICT_LOCATION_SUBNETS: publicSignatureStrictLocationSubnets = 'false',
	PUBLIC_SIGNATURE_EXTRA_CIDRS: publicSignatureExtraCidrs = '',
	DENYLIST_FAIL_CLOSED: denylistFailClosed = 'false'
} = process.env

const signedCookie = resolveSecret(signedCookieRaw)
const accessTokenSecret = resolveSecret(accessTokenSecretRaw)
const refreshTokenSecret = resolveSecret(refreshTokenSecretRaw)
const todoEncryptionKey = resolveSecret(todoEncryptionKeyRaw)

type Config = {
	env: string
	isProd: boolean
	trustProxy: string
	baseApiUrl: string
	corsAllowedOrigins?: (string | RegExp)[]
	port: string
	postgres: {
		user: string
		password: string
		host: string
		port: string | number
		dbName: string
		ssl: boolean
	}
	redis: {
		host: string
		port: number
		password: string
	}
	mongo: {
		url?: string
		host: string
		port: number
		user: string
		password: string
		dbName: string
		failoverEnabled: boolean
	}
	rabbitmq: {
		host: string
		port: number
		user: string
		password: string
		secure: boolean
		vhost: string
		exchange: string
	}
	internalSharedSecret?: string
	signedCookie: string
	accessTokenSecret: string
	refreshTokenSecret: string
	accessTokenExpiresIn: number
	refreshTokenExpiresIn: number
	smtpEmail: string
	smtpPassword: string
	smtpHost: string
	smtpPort: number
	smtpSecure: boolean
	mailNotificationsEnabled: boolean
	todoEncryptionKey: string
	ldap: {
		useRealLdap: boolean
		url: string
		baseDn: string
		domain: string
		bindDn: string
		bindPassword: string
		searchFilter: string
		tlsRejectUnauthorized: boolean
		timeoutMs: number
	}
	uploadDir: string
	requireOptimisticVersion: boolean
	ticketSlaJobEnabled: boolean
	ticketSlaJobIntervalMs: number
	enableSwagger: boolean
	denylistFailClosed: boolean
	publicSignature: {
		clientId: string
		restrictToPrivateNetwork: boolean
		strictLocationSubnets: boolean
		extraCidrs: string[]
	}
}

export const config: Config = {
	env,
	isProd,
	trustProxy,
	baseApiUrl: '/api/v1',
	corsAllowedOrigins: corsAllowedOrigins
		.split(',')
		.map(origin => origin.trim())
		.filter(Boolean)
		.map(trimmed => {
			// Si empieza y termina con '/', lo convertimos a RegExp
			if (trimmed.startsWith('/') && trimmed.endsWith('/') && trimmed.length > 2) {
				// Eliminamos las barras inicial y final para crear el objeto RegExp
				return new RegExp(trimmed.slice(1, -1))
			}
			return trimmed
		}),
	port,
	postgres: {
		user: postgresUser,
		password: postgresPassword,
		host: postgresHost,
		port: postgresPort,
		dbName: postgresDBName,
		ssl: postgresSSL === 'true'
	},
	redis: {
		host: redisHost,
		port: Number(redisPort),
		password: redisPassword
	},
	mongo: {
		url: mongoUrl || undefined,
		host: mongoHost,
		port: Number(mongoPort) || 27017,
		user: mongoUser,
		password: mongoPassword,
		dbName: mongoDB,
		failoverEnabled: mongoFailoverEnabled !== 'false'
	},
	rabbitmq: {
		host: rabbitmqHost || 'localhost',
		port: Number(rabbitmqPort) || 5672,
		user: rabbitmqUser,
		password: rabbitmqPassword,
		secure: rabbitmqSecure === 'true',
		vhost: rabbitmqVhost || '/',
		exchange: rabbitmqExchange || 'inventoryapp-events'
	},
	ldap: {
		useRealLdap: useRealLdap === 'true',
		url: ldapUrl,
		baseDn: ldapBaseDn,
		domain: ldapDomain,
		bindDn: ldapBindDn,
		bindPassword: ldapBindPassword,
		searchFilter: ldapSearchFilter,
		tlsRejectUnauthorized: ldapTlsRejectUnauthorized !== 'false',
		timeoutMs: Number(ldapTimeoutMs) || 5000
	},
	signedCookie,
	accessTokenSecret,
	refreshTokenSecret,
	internalSharedSecret,
	accessTokenExpiresIn: Number(accessTokenExpiresIn),
	refreshTokenExpiresIn: Number(refreshTokenExpiresIn),
	// accessTokenRedisExpiresIn: Number(accessTokenExpiresIn) * 60,
	// refreshTokenRedisExpiresIn: 60 * 60 * 24 * Number(refreshTokenExpiresIn),
	smtpEmail,
	smtpPassword,
	smtpHost,
	smtpPort: Number(smtpPort) || 587,
	smtpSecure: smtpSecure === 'true',
	mailNotificationsEnabled: mailNotificationsEnabled === 'true',
	todoEncryptionKey,
	uploadDir,
	requireOptimisticVersion: requireOptimisticVersion !== 'false',
	ticketSlaJobEnabled: env !== 'test' && ticketSlaJobEnabled !== 'false',
	ticketSlaJobIntervalMs: Math.max(30_000, Number(ticketSlaJobIntervalMs) || 5 * 60 * 1000),
	enableSwagger: enableSwaggerRaw !== undefined ? enableSwaggerRaw === 'true' : !isProd,
	denylistFailClosed: denylistFailClosed === 'true',
	publicSignature: {
		clientId: publicSignatureClientId.trim() || 'corporate-signature-widget',
		restrictToPrivateNetwork: publicSignatureRestrictPrivateNetwork !== 'false',
		strictLocationSubnets: publicSignatureStrictLocationSubnets === 'true',
		extraCidrs: publicSignatureExtraCidrs
			.split(',')
			.map(entry => entry.trim())
			.filter(Boolean)
	}
}

const MIN_SECRET_LENGTH = 32

const INSECURE_PRODUCTION_SECRETS: Array<{
	envVar: string
	key: 'accessTokenSecret' | 'refreshTokenSecret' | 'signedCookie' | 'todoEncryptionKey'
	insecureValue: string
}> = [
	{ envVar: 'ACCESS_TOKEN_SECRET', key: 'accessTokenSecret', insecureValue: 'access_token_scret' },
	{ envVar: 'REFRESH_TOKEN_SECRET', key: 'refreshTokenSecret', insecureValue: 'refresh_token_scret' },
	{ envVar: 'SIGNED_COOKIE_SECRET', key: 'signedCookie', insecureValue: 'signed_cookie_secret' },
	{
		envVar: 'TODO_ENCRYPTION_KEY',
		key: 'todoEncryptionKey',
		insecureValue: 'inventario-todo-dev-encryption-key-change-in-prod'
	}
]

const KNOWN_WEAK_PASSWORDS = new Set(['', 'Man12345*', 'Man12345', 'guest', 'postgres', 'password', 'admin', '123456'])

export type ProductionSecretsConfig = Pick<
	Config,
	| 'isProd'
	| 'accessTokenSecret'
	| 'refreshTokenSecret'
	| 'signedCookie'
	| 'todoEncryptionKey'
	| 'internalSharedSecret'
> & {
	postgres: Pick<Config['postgres'], 'password'>
	redis: Pick<Config['redis'], 'password'>
	rabbitmq: Pick<Config['rabbitmq'], 'password'>
}

export function assertProductionSecrets(cfg: ProductionSecretsConfig): void {
	if (!cfg.isProd) {
		return
	}

	const invalidVars: string[] = []

	for (const { envVar, key, insecureValue } of INSECURE_PRODUCTION_SECRETS) {
		const value = cfg[key]?.trim() ?? ''
		if (!value || value === insecureValue || value.length < MIN_SECRET_LENGTH) {
			invalidVars.push(envVar)
		}
	}

	const internalKey = cfg.internalSharedSecret?.trim() ?? ''
	if (!internalKey || internalKey.length < MIN_SECRET_LENGTH) {
		invalidVars.push('INTERNAL_SHARED_SECRET')
	}

	const infraPasswords: Array<[string, string]> = [
		['POSTGRES_PASSWORD', cfg.postgres.password?.trim() ?? ''],
		['REDIS_PASSWORD', cfg.redis.password?.trim() ?? ''],
		['RABBITMQ_PASSWORD', cfg.rabbitmq.password?.trim() ?? '']
	]
	for (const [envVar, value] of infraPasswords) {
		if (KNOWN_WEAK_PASSWORDS.has(value)) {
			invalidVars.push(envVar)
		}
	}

	if (invalidVars.length > 0) {
		throw new Error(`Configuración insegura en producción. Defina valores seguros para: ${invalidVars.join(', ')}`)
	}
}

assertProductionSecrets(config)

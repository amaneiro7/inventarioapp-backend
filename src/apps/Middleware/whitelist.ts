import { config } from '../../Contexts/Shared/infrastructure/config'

const DEV_ONLY_HOSTS = ['localhost', '127.0.0.1', 'mandev']

const CORPORATE_HOSTS = [
	'10.0.12.106',
	'10.0.12.113',
	'10.0.11.111',
	'10.235.1.65',
	'10.235.1.13',
	'srvdocker',
	'srvdockerdb',
	'srvsoporte',
	'10.0.11.100',
	'srvdocker.corp.bnc.com',
	'srvdockerdb.corp.bnc.com'
]

export function buildCorsWhitelist({
	isProd,
	corsAllowedOrigins = [],
	serverHosts = []
}: {
	isProd: boolean
	corsAllowedOrigins?: (string | RegExp)[]
	serverHosts?: (string | undefined)[]
}): (string | RegExp)[] {
	const normalizedServerHosts = serverHosts.map(h => h?.trim() ?? '').filter(Boolean)
	const entries: (string | RegExp)[] = [
		...(isProd ? [] : DEV_ONLY_HOSTS),
		...CORPORATE_HOSTS,
		...normalizedServerHosts,
		...corsAllowedOrigins
	]
	return Array.from(new Set(entries))
}

/**
 * @description A list of allowed origins for CORS (Cross-Origin Resource Sharing).
 * Only requests from these domains will be permitted. Localhost/dev hosts are excluded in production.
 */
export const whitelist: (string | RegExp)[] = buildCorsWhitelist({
	isProd: config.isProd,
	corsAllowedOrigins: config.corsAllowedOrigins ?? [],
	serverHosts: [process.env.SERVER_NAME, process.env.SERVER_FULLNAME, process.env.SERVER_IP]
})

import { type CorsOptions } from 'cors'
import { whitelist } from './whitelist'
import { config } from '../../Contexts/Shared/infrastructure/config'

export function isOriginAllowed(
	origin: string | undefined,
	allowedList: (string | RegExp)[],
	isProd: boolean
): boolean {
	if (!origin) {
		return true
	}

	let parsedUrl: URL
	try {
		parsedUrl = new URL(origin)
	} catch {
		return false
	}

	const hostname = parsedUrl.hostname.toLowerCase()
	const normalizedOrigin = parsedUrl.origin.toLowerCase()

	const matchesWhitelist = allowedList.some(entry => {
		if (entry instanceof RegExp) {
			return entry.test(origin)
		}

		const trimmed = entry.trim().toLowerCase()
		if (!trimmed) {
			return false
		}

		if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
			try {
				return new URL(trimmed).origin.toLowerCase() === normalizedOrigin
			} catch {
				return false
			}
		}

		return hostname === trimmed
	})

	if (matchesWhitelist) {
		return true
	}

	return !isProd && hostname.endsWith('.devtunnels.ms')
}

/**
 * @description CORS (Cross-Origin Resource Sharing) configuration options.
 * This configuration defines how the server responds to cross-origin requests.
 * It uses a whitelist to allow requests from specific domains, enhancing security.
 * It also allows requests from `*.devtunnels.ms` outside production for development purposes.
 */
export const options: CorsOptions = {
	/**
	 * @description Determines if a request's origin is allowed.
	 * @param {string | undefined} origin - The origin of the incoming request.
	 * @param {(err: Error | null, allow?: boolean) => void} callback - The callback to resolve the origin check.
	 */
	origin: (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void) => {
		if (isOriginAllowed(origin, whitelist, config.isProd)) {
			callback(null, true)
		} else {
			callback(new Error('Not allowed by CORS'))
		}
	},
	// Allow credentials (e.g., cookies, authorization headers) to be sent
	credentials: true,
	// Define the headers that are allowed in requests
	allowedHeaders: [
		'Content-Type',
		'Authorization',
		'Access-Control-Allow-Credentials',
		'Access-Control-Allow-Origin',
		'x-client-id'
	],
	// Define the headers that are exposed to the client-side script
	exposedHeaders: ['Content-Type', 'Authorization', 'Access-Control-Allow-Credentials', 'Access-Control-Allow-Origin']
}

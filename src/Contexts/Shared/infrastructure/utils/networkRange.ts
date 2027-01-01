import type { Request } from 'express'

export function normalizeClientIp(raw: unknown): string | undefined {
	if (typeof raw !== 'string') {
		return undefined
	}

	let ip = raw.trim()
	if (!ip || ip.toLowerCase() === 'unknown') {
		return undefined
	}

	if (ip.toLowerCase().startsWith('::ffff:')) {
		ip = ip.slice(7)
	}

	// Remove optional IPv4 port (e.g., "10.235.1.50:54321")
	if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(ip)) {
		ip = ip.slice(0, ip.lastIndexOf(':'))
	}

	return ip || undefined
}

/**
 * Returns the client IP resolved by Express according to `trust proxy`,
 * falling back to the TCP socket address without trusting raw client-supplied
 * `X-Forwarded-For` prefixes directly.
 */
export function getTrustedClientIp(req: Request): string | undefined {
	return normalizeClientIp(req.ip) ?? normalizeClientIp(req.socket?.remoteAddress)
}

function ipv4ToInt(ip: string): number | null {
	const parts = ip.split('.')
	if (parts.length !== 4) {
		return null
	}
	let result = 0
	for (const part of parts) {
		if (!/^\d{1,3}$/.test(part)) {
			return null
		}
		const octet = Number(part)
		if (octet < 0 || octet > 255) {
			return null
		}
		result = (result << 8) + octet
	}
	return result >>> 0
}

export function isLoopbackIp(ip: string): boolean {
	const normalized = normalizeClientIp(ip)?.toLowerCase()
	if (!normalized) {
		return false
	}
	if (normalized === '::1') {
		return true
	}
	const ipv4 = ipv4ToInt(normalized)
	return ipv4 !== null && ipv4 >>> 24 === 127
}

export function isPrivateOrLoopbackIp(ip: string): boolean {
	const normalized = normalizeClientIp(ip)?.toLowerCase()
	if (!normalized) {
		return false
	}
	if (isLoopbackIp(normalized)) {
		return true
	}

	const ipv4 = ipv4ToInt(normalized)
	if (ipv4 !== null) {
		// 10.0.0.0/8
		if (ipv4 >>> 24 === 10) return true
		// 172.16.0.0/12
		if (ipv4 >>> 20 === 0xac1) return true
		// 192.168.0.0/16
		if (ipv4 >>> 16 === 0xc0a8) return true
		return false
	}

	// IPv6 Unique Local (fc00::/7) and Link-Local (fe80::/10)
	if (normalized.includes(':')) {
		return (
			normalized.startsWith('fc') ||
			normalized.startsWith('fd') ||
			normalized.startsWith('fe8') ||
			normalized.startsWith('fe9') ||
			normalized.startsWith('fea') ||
			normalized.startsWith('feb')
		)
	}

	return false
}

export function ipMatchesCidrOrSubnet(ip: string, cidrOrSubnet: string, defaultPrefix = 24): boolean {
	const normalizedIp = normalizeClientIp(ip)?.toLowerCase()
	const rawRange = cidrOrSubnet.trim().toLowerCase()
	if (!normalizedIp || !rawRange) {
		return false
	}

	if (normalizedIp === rawRange) {
		return true
	}

	const ipInt = ipv4ToInt(normalizedIp)
	if (ipInt === null) {
		return false
	}

	const [basePart, prefixPart, ...extra] = rawRange.split('/')
	if (extra.length > 0 || !basePart) {
		return false
	}

	const rangeInt = ipv4ToInt(basePart)
	if (rangeInt === null) {
		return false
	}

	const prefixLength = prefixPart !== undefined ? Number(prefixPart) : defaultPrefix
	if (!Number.isInteger(prefixLength) || prefixLength < 0 || prefixLength > 32) {
		return false
	}

	const mask = prefixLength === 0 ? 0 : (0xffffffff << (32 - prefixLength)) >>> 0
	return (ipInt & mask) >>> 0 === (rangeInt & mask) >>> 0
}

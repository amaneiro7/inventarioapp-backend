import type { Request } from 'express'

function normalizeIp(raw: unknown): string | undefined {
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

	// Remover puerto opcional en direcciones IPv4 (ej. "10.235.1.50:54321")
	if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(ip)) {
		ip = ip.slice(0, ip.lastIndexOf(':'))
	}

	return ip || undefined
}

function extractFirstForwardedIp(headerValue: string | string[] | undefined): string | undefined {
	if (!headerValue) {
		return undefined
	}
	const rawList = Array.isArray(headerValue) ? headerValue : [headerValue]
	for (const entry of rawList) {
		for (const candidate of entry.split(',')) {
			const normalized = normalizeIp(candidate)
			if (normalized) {
				return normalized
			}
		}
	}
	return undefined
}

export function getClientIp(req: Request): string | undefined {
	const trustProxyEnabled = req.app?.get?.('trust proxy') !== false

	if (trustProxyEnabled) {
		// 1. Primer salto válido en X-Forwarded-For (útil incluso con múltiples proxies encadenados)
		const forwardedIp = extractFirstForwardedIp(req.headers?.['x-forwarded-for'])
		if (forwardedIp) {
			return forwardedIp
		}

		// 2. Cabecera directa de Nginx ($remote_addr)
		const realIp = extractFirstForwardedIp(req.headers?.['x-real-ip'])
		if (realIp) {
			return realIp
		}
	}

	// 3. IP resuelta por Express según configuración de trust proxy
	const expressIp = normalizeIp(req.ip)
	if (expressIp) {
		return expressIp
	}

	// 4. Fallback directo al socket TCP
	return normalizeIp(req.socket?.remoteAddress)
}

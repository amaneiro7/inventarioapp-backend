import type { Request } from 'express'

export function getClientIp(req: Request): string | undefined {
	// 1. Con 'trust proxy' activo en Express, req.ip ya devuelve la IP real del cliente
	if (req.ip) {
		return req.ip
	}

	// 2. Cabecera directa de Nginx ($remote_addr)
	const realIp = req.headers['x-real-ip']
	if (typeof realIp === 'string' && realIp.trim()) {
		return realIp.trim()
	}

	// 3. Primer salto de X-Forwarded-For (en caso de múltiples proxies)
	const forwardedFor = req.headers['x-forwarded-for']
	if (typeof forwardedFor === 'string' && forwardedFor.trim()) {
		return forwardedFor.split(',')[0].trim()
	}

	return req.socket.remoteAddress
}
import type { NextFunction, Request, Response } from 'express'
import { randomBytes } from 'node:crypto'
import helmet, { type HelmetOptions } from 'helmet'
import compression from 'compression'
import { config } from '../../Contexts/Shared/infrastructure/config'

const nonceMiddleware = (req: Request, res: Response, next: NextFunction) => {
	// Generar un nonce único para cada respuesta y almacenarlo en res.locals
	res.locals.cspNonce = randomBytes(16).toString('base64')
	next()
}

const baseCspDirectives = {
	defaultSrc: ["'self'"], // Only allow resources from the same origin by default
	fontSrc: ["'self'", 'https://fonts.gstatic.com'], // Allow fonts from self and Google Fonts
	imgSrc: ["'self'", 'data:'], // Allow images from self and data URIs
	connectSrc: ["'self'", 'https://srvdocker.corp.bnc.com'], // Limit AJAX, WebSockets, etc. to the same origin
	objectSrc: ["'none'"], // Disallow plugins like Flash
	// SOLUCIÓN A CLICKJACKING
	frameAncestors: ["'self'"]
}

const baseHelmetConfig = {
	// SOLUCIÓN A HSTS (Empieza con un maxAge bajo como 1 mes si estás probando)
	strictTransportSecurity: {
		maxAge: 31536000, // 1 año en segundos
		includeSubDomains: true,
		preload: true
	},
	// SOLUCIÓN A COOP
	crossOriginOpenerPolicy: { policy: 'same-origin' as const },
	referrerPolicy: { policy: 'strict-origin-when-cross-origin' as const } // A modern, secure referrer policy
}

// Enhanced Helmet configuration with a strict Content Security Policy
const strictHelmetOptions: HelmetOptions = {
	...baseHelmetConfig,
	contentSecurityPolicy: {
		directives: {
			...baseCspDirectives,
			scriptSrc: ["'self'", (req, res) => `'nonce-${(res as Response).locals.cspNonce}'`],
			styleSrc: ["'self'", 'https://fonts.googleapis.com'],
			upgradeInsecureRequests: [], // Automatically upgrade HTTP requests to HTTPS
			// SOLUCIÓN A TRUSTED TYPES
			requireTrustedTypesFor: ["'script'"]
		}
	}
}

// Swagger UI requiere estilos inline e innerHTML (no soporta TrustedHTML estricto)
const swaggerHelmetOptions: HelmetOptions = {
	...baseHelmetConfig,
	contentSecurityPolicy: {
		directives: {
			...baseCspDirectives,
			scriptSrc: ["'self'", "'unsafe-inline'"],
			styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
			upgradeInsecureRequests: null
		}
	}
}

const strictHelmet = helmet(strictHelmetOptions)
const swaggerHelmet = helmet(swaggerHelmetOptions)

const helmetByRoute = (req: Request, res: Response, next: NextFunction) => {
	if (config.enableSwagger && req.path.startsWith(`${config.baseApiUrl}/api-docs`)) {
		return swaggerHelmet(req, res, next)
	}
	return strictHelmet(req, res, next)
}

// Fine-tuned Compression configuration
const compressionOptions = {
	level: 6, // A good balance between compression and CPU usage
	threshold: 1024, // Don't compress responses smaller than 1kb
	filter: (req: Request, res: Response) => {
		// Don't compress if the request has a 'x-no-compression' header
		if (req.headers['x-no-compression']) {
			return false
		}
		// Fallback to the default filter
		return compression.filter(req, res)
	}
}

/**
 * @description A centralized middleware with enhanced security and performance configurations.
 */
export const security = [nonceMiddleware, helmetByRoute, compression(compressionOptions)]

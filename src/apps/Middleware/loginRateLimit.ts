import { rateLimit, type Options } from 'express-rate-limit'

const AUTH_RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000 // 15 minutes

/**
 * @description Creates a rate limiter for login attempts.
 * Skips successful responses so shared corporate NAT IPs are not locked out by valid logins.
 */
export function createLoginLimiter(overrides: Partial<Options> = {}) {
	return rateLimit({
		windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
		limit: 5,
		skipSuccessfulRequests: true,
		message: {
			message:
				'Demasiados intentos de inicio de sesión desde esta IP, por favor intente de nuevo después de 15 minutos',
			statusCode: 429
		},
		standardHeaders: true,
		legacyHeaders: false,
		...overrides
	})
}

/**
 * @description Creates a rate limiter for expired password change attempts.
 * Skips successful responses so valid password updates do not consume the failure budget.
 */
export function createChangeExpiredPasswordLimiter(overrides: Partial<Options> = {}) {
	return rateLimit({
		windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
		limit: 10,
		skipSuccessfulRequests: true,
		message: {
			message:
				'Demasiados intentos de cambio de contraseña desde esta IP, por favor intente de nuevo después de 15 minutos',
			statusCode: 429
		},
		standardHeaders: true,
		legacyHeaders: false,
		...overrides
	})
}

/**
 * @description Creates a rate limiter for refresh token requests.
 */
export function createRefreshTokenLimiter(overrides: Partial<Options> = {}) {
	return rateLimit({
		windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
		limit: 30,
		message: {
			message:
				'Demasiadas solicitudes de renovación de sesión desde esta IP, por favor intente de nuevo después de 15 minutos',
			statusCode: 429
		},
		standardHeaders: true,
		legacyHeaders: false,
		...overrides
	})
}

/**
 * @description Creates a strict rate limiter for the public employee signature endpoint.
 */
export function createPublicSignatureLimiter(overrides: Partial<Options> = {}) {
	return rateLimit({
		windowMs: AUTH_RATE_LIMIT_WINDOW_MS,
		limit: 20,
		message: {
			message: 'Demasiadas consultas de firma desde esta IP, por favor intente de nuevo después de 15 minutos',
			statusCode: 429
		},
		standardHeaders: true,
		legacyHeaders: false,
		...overrides
	})
}

export const loginLimiter = createLoginLimiter()
export const changeExpiredPasswordLimiter = createChangeExpiredPasswordLimiter()
export const refreshTokenLimiter = createRefreshTokenLimiter()
export const publicSignatureLimiter = createPublicSignatureLimiter()

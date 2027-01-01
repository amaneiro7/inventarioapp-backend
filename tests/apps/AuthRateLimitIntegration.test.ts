import express, { Router, type Express, type Request, type Response } from 'express'
import type { Server } from 'node:http'
import {
	changeExpiredPasswordLimiter,
	createChangeExpiredPasswordLimiter,
	createLoginLimiter,
	createPublicSignatureLimiter,
	createRefreshTokenLimiter,
	loginLimiter,
	publicSignatureLimiter,
	refreshTokenLimiter
} from '../../src/apps/Middleware/loginRateLimit'

const noopController = { run: jest.fn() }

jest.mock('p-limit', () => ({
	__esModule: true,
	default:
		() =>
		<T>(fn: () => Promise<T> | T) =>
			fn()
}))

jest.mock('../../src/apps/di/container', () => ({
	container: {
		resolve: jest.fn(() => noopController)
	}
}))

interface RouteLayer {
	route?: {
		path: string
		methods: Record<string, boolean>
		stack: Array<{ handle: unknown }>
	}
}

function findRouteHandles(router: Router, targetPath: string, method: string): unknown[] {
	const stack = (router as unknown as { stack: RouteLayer[] }).stack
	const layer = stack.find(item => item.route?.path === targetPath && item.route.methods[method])
	return layer?.route?.stack.map(entry => entry.handle) ?? []
}

async function withServer(app: Express, run: (baseUrl: string) => Promise<void>): Promise<void> {
	const server: Server = await new Promise(resolve => {
		const instance = app.listen(0, '127.0.0.1', () => resolve(instance))
	})
	try {
		const address = server.address() as { port: number }
		await run(`http://127.0.0.1:${address.port}`)
	} finally {
		server.closeAllConnections?.()
		await new Promise<void>((resolve, reject) => {
			server.close(err => (err ? reject(err) : resolve()))
		})
	}
}

describe('Auth Rate Limiting Integration', () => {
	it('allows 5 failed login attempts, blocks the 6th with 429 and RateLimit headers, and skips successful logins', async () => {
		const app = express()
		app.use(express.json())
		app.post('/login', createLoginLimiter(), (req: Request, res: Response) => {
			if (req.body?.password === 'valid') {
				res.status(200).json({ ok: true })
				return
			}
			res.status(401).json({ message: 'Invalid credentials' })
		})

		await withServer(app, async baseUrl => {
			// Successful requests must not consume the failure quota
			for (let i = 0; i < 6; i += 1) {
				const okRes = await fetch(`${baseUrl}/login`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ password: 'valid' })
				})
				expect(okRes.status).toBe(200)
			}

			for (let i = 0; i < 5; i += 1) {
				const failRes = await fetch(`${baseUrl}/login`, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ password: 'wrong' })
				})
				expect(failRes.status).toBe(401)
				expect(failRes.headers.get('ratelimit-limit')).toBe('5')
			}

			const blockedRes = await fetch(`${baseUrl}/login`, {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ password: 'wrong' })
			})
			expect(blockedRes.status).toBe(429)
			expect(((await blockedRes.json()) as { statusCode: number }).statusCode).toBe(429)
			expect(blockedRes.headers.get('ratelimit-remaining')).toBe('0')
		})
	})

	it('rate limits expired password changes after repeated failures while skipping successes', async () => {
		const app = express()
		app.use(express.json())
		app.patch('/change-expired-password', createChangeExpiredPasswordLimiter(), (req: Request, res: Response) => {
			if (req.body?.ok) {
				res.status(200).json({ ok: true })
				return
			}
			res.status(401).json({ message: 'Unauthorized' })
		})

		await withServer(app, async baseUrl => {
			for (let i = 0; i < 12; i += 1) {
				const okRes = await fetch(`${baseUrl}/change-expired-password`, {
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ ok: true })
				})
				expect(okRes.status).toBe(200)
			}

			for (let i = 0; i < 10; i += 1) {
				const failRes = await fetch(`${baseUrl}/change-expired-password`, {
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ ok: false })
				})
				expect(failRes.status).toBe(401)
			}

			const blockedRes = await fetch(`${baseUrl}/change-expired-password`, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ ok: false })
			})
			expect(blockedRes.status).toBe(429)
			expect(((await blockedRes.json()) as { statusCode: number }).statusCode).toBe(429)
		})
	})

	it('rate limits refresh token requests after exceeding the limit', async () => {
		const app = express()
		app.get('/refresh-token', createRefreshTokenLimiter({ limit: 3 }), (_req: Request, res: Response) => {
			res.status(200).json({ accessToken: 'next' })
		})

		await withServer(app, async baseUrl => {
			for (let i = 0; i < 3; i += 1) {
				const okRes = await fetch(`${baseUrl}/refresh-token`)
				expect(okRes.status).toBe(200)
			}

			const blockedRes = await fetch(`${baseUrl}/refresh-token`)
			expect(blockedRes.status).toBe(429)
			expect(((await blockedRes.json()) as { statusCode: number }).statusCode).toBe(429)
		})
	})

	it('rate limits public signature requests after exceeding 20 requests', async () => {
		const app = express()
		app.get(
			'/public/employees/signature/:identifier',
			createPublicSignatureLimiter(),
			(_req: Request, res: Response) => {
				res.status(200).json({ ok: true })
			}
		)

		await withServer(app, async baseUrl => {
			for (let i = 0; i < 20; i += 1) {
				const okRes = await fetch(`${baseUrl}/public/employees/signature/jdoe`)
				expect(okRes.status).toBe(200)
			}

			const blockedRes = await fetch(`${baseUrl}/public/employees/signature/jdoe`)
			expect(blockedRes.status).toBe(429)
			expect(((await blockedRes.json()) as { statusCode: number }).statusCode).toBe(429)
		})
	})

	it('mounts auth and signature rate limiters and removes legacy GET /auth/refresh-token', async () => {
		const { register: registerAuthRoutes } =
			require('../../src/apps/routes/auth/auth.route') as typeof import('../../src/apps/routes/auth/auth.route')
		const { register: registerUserRoutes } =
			require('../../src/apps/routes/user/user.route') as typeof import('../../src/apps/routes/user/user.route')
		const { register: registerSignatureRoutes } =
			require('../../src/apps/routes/employee/employee-signature.route') as typeof import('../../src/apps/routes/employee/employee-signature.route')

		const router = Router()
		await registerAuthRoutes(router)
		await registerUserRoutes(router)
		await registerSignatureRoutes(router)

		expect(findRouteHandles(router, '/auth/login/local', 'post')[0]).toBe(loginLimiter)
		expect(findRouteHandles(router, '/auth/login/ldap', 'post')[0]).toBe(loginLimiter)
		expect(findRouteHandles(router, '/auth/refresh-token', 'post')[0]).toBe(refreshTokenLimiter)
		expect(findRouteHandles(router, '/auth/refresh-token', 'get')).toHaveLength(0)
		expect(findRouteHandles(router, '/users/change-expired-password', 'patch')[0]).toBe(
			changeExpiredPasswordLimiter
		)
		expect(findRouteHandles(router, '/public/employees/signature/:identifier', 'get')[0]).toBe(
			publicSignatureLimiter
		)
	})
})

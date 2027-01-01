import type { Router } from 'express'
import { type Logger } from '../../src/Contexts/Shared/domain/Logger'

const mockHealthService = {
	run: jest.fn()
}

jest.mock('p-limit', () => ({
	__esModule: true,
	default:
		() =>
		<T>(fn: () => Promise<T> | T) =>
			fn()
}))

jest.mock('../../src/apps/di/container', () => ({
	container: {
		resolve: jest.fn((name: string) => {
			if (name === 'healthGetController') {
				const { HealthGetController } = require('../../src/apps/controllers/shared/health.get.controller')
				return new HealthGetController()
			}
			if (name === 'healthCheckService') {
				return mockHealthService
			}
			throw new Error(`Unexpected resolve: ${name}`)
		})
	}
}))

jest.mock('../../src/apps/routes', () => ({
	registerRoutes: ({ express: app }: { express: import('express').Express }) => {
		const { Router: ExpressRouter } = require('express') as typeof import('express')
		const { criteriaConverterMiddleware } = require('../../src/apps/Middleware/criteriaConverterMiddleware')
		const router: Router = ExpressRouter()

		router.get('/test-criteria', criteriaConverterMiddleware, (req, res) => {
			res.status(200).json({
				filtersCount: req.criteria?.filters.value.length ?? 0,
				firstField: req.criteria?.filters.value[0]?.field.value ?? null,
				firstValue: req.criteria?.filters.value[0]?.value.value ?? null
			})
		})

		// Prueba clave de Express 5: error asíncrono sin try/catch capturado por errorHandler global
		router.get('/test-async-throw', async () => {
			const { ApiError } = require('../../src/Contexts/Shared/domain/errors/ApiError')
			throw new ApiError(418, 'Express 5 async error forwarded automatically')
		})

		app.use('/api/v1', router)
	}
}))

describe('Express 5 Server Integration', () => {
	let serverInstance: import('../../src/apps/server').Server
	let baseUrl: string

	const mockLogger = {
		info: jest.fn(),
		error: jest.fn(),
		warn: jest.fn(),
		debug: jest.fn()
	} as unknown as Logger

	beforeAll(async () => {
		const { Server } = require('../../src/apps/server') as typeof import('../../src/apps/server')
		serverInstance = new Server({ logger: mockLogger, port: '0' })
		await serverInstance.listen()
		const address = serverInstance.getHTTPServer()?.address() as { port: number }
		baseUrl = `http://127.0.0.1:${address.port}`
	})

	afterAll(async () => {
		serverInstance.getHTTPServer()?.closeAllConnections?.()
		await serverInstance.stop()
	})

	beforeEach(() => {
		jest.clearAllMocks()
	})

	it('serves root /, /health and Swagger UI /api/v1/api-docs/ under Express 5 middlewares', async () => {
		const rootRes = await fetch(`${baseUrl}/`)
		expect(rootRes.status).toBe(200)
		expect(await rootRes.text()).toContain('Servidor de Inventario')

		mockHealthService.run.mockResolvedValueOnce({
			httpStatus: 200,
			report: {
				status: 'ok',
				timestamp: '2026-12-23T00:00:00.000Z',
				uptimeSeconds: 1,
				services: { postgres: 'up', redis: 'up', rabbitmq: 'up', mongo: 'up' }
			}
		})
		const healthRes = await fetch(`${baseUrl}/health`)
		expect(healthRes.status).toBe(200)

		const docsRes = await fetch(`${baseUrl}/api/v1/api-docs/`)
		expect(docsRes.status).toBe(200)
		expect(docsRes.headers.get('content-security-policy')).toContain("'unsafe-inline'")
	})

	it('parses nested query filters with extended query parser and forwards unhandled async rejections to errorHandler', async () => {
		const criteriaRes = await fetch(
			`${baseUrl}/api/v1/test-criteria?filters[0][field]=categoryId&filters[0][operator]==&filters[0][value]=3`
		)
		expect(criteriaRes.status).toBe(200)
		expect(await criteriaRes.json()).toEqual({
			filtersCount: 1,
			firstField: 'categoryId',
			firstValue: '3'
		})

		const asyncErrRes = await fetch(`${baseUrl}/api/v1/test-async-throw`)
		expect(asyncErrRes.status).toBe(418)
		const errBody = (await asyncErrRes.json()) as { status: string; statusCode: number; message: string }
		expect(errBody).toMatchObject({
			status: 'error',
			statusCode: 418,
			message: 'Express 5 async error forwarded automatically'
		})
	})

	it('disables Swagger UI and keeps strict CSP when config.enableSwagger is false (#7)', async () => {
		const { config } =
			require('../../src/Contexts/Shared/infrastructure/config') as typeof import('../../src/Contexts/Shared/infrastructure/config')
		const { Server } = require('../../src/apps/server') as typeof import('../../src/apps/server')
		const prev = config.enableSwagger
		config.enableSwagger = false
		const disabledSwaggerServer = new Server({ logger: mockLogger, port: '0' })
		try {
			await disabledSwaggerServer.listen()
			const address = disabledSwaggerServer.getHTTPServer()?.address() as { port: number }
			const res = await fetch(`http://127.0.0.1:${address.port}/api/v1/api-docs/`)
			expect(res.status).toBe(404)
			expect(res.headers.get('content-security-policy')).not.toContain("'unsafe-inline'")
		} finally {
			config.enableSwagger = prev
			disabledSwaggerServer.getHTTPServer()?.closeAllConnections?.()
			await disabledSwaggerServer.stop()
		}
	})
})

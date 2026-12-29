import { asFunction, createContainer } from 'awilix'
import { Router } from 'express'
import { register as registerTicketCatalogDI } from '../../src/apps/di/ticket/ticket-catalog.di'

const testContainer = createContainer({ injectionMode: 'PROXY', strict: true })
registerTicketCatalogDI(testContainer)
testContainer.register({
	employeeRepository: asFunction(() => ({ findById: jest.fn() })).transient(),
	eventBus: asFunction(() => ({ publish: jest.fn() })).singleton()
})

jest.doMock('../../src/apps/di/container', () => ({
	container: testContainer
}))

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { register: registerTicketCatalogRoutes } = require('../../src/apps/routes/ticket/ticket-catalog.route') as {
	register: (router: Router) => void
}

describe('TicketCatalog routes & Awilix DI integration', () => {
	it('resolves all TicketCatalog controllers from strict Awilix container and mounts all endpoints', () => {
		const router = Router()
		expect(() => registerTicketCatalogRoutes(router)).not.toThrow()

		const registeredRoutes = (router.stack as Array<{ route?: { path: string; methods: Record<string, boolean> } }>)
			.filter(layer => layer.route)
			.map(layer => ({
				path: layer.route!.path,
				methods: Object.keys(layer.route!.methods).filter(m => layer.route!.methods[m])
			}))

		expect(registeredRoutes).toEqual(
			expect.arrayContaining([
				{ path: '/ticket-catalog/portal', methods: ['get'] },
				{ path: '/ticket-catalog', methods: ['get'] },
				{ path: '/ticket-catalog/areas', methods: ['post'] },
				{ path: '/ticket-catalog/areas/:id', methods: ['patch'] },
				{ path: '/ticket-catalog/areas/:id', methods: ['delete'] },
				{ path: '/ticket-catalog/categories', methods: ['post'] },
				{ path: '/ticket-catalog/categories/:id', methods: ['patch'] },
				{ path: '/ticket-catalog/categories/:id', methods: ['delete'] },
				{ path: '/ticket-catalog/templates', methods: ['post'] },
				{ path: '/ticket-catalog/templates/:id', methods: ['patch'] },
				{ path: '/ticket-catalog/templates/:id', methods: ['delete'] },
				{ path: '/ticket-catalog/routing-rules', methods: ['get'] },
				{ path: '/ticket-catalog/routing-rules', methods: ['post'] },
				{ path: '/ticket-catalog/routing-rules/:id', methods: ['patch'] },
				{ path: '/ticket-catalog/routing-rules/:id', methods: ['delete'] },
				{ path: '/ticket-catalog/routing-rules/preview', methods: ['post'] }
			])
		)
	})
})

import { asFunction, createContainer } from 'awilix'
import { Router } from 'express'
import { register as registerTicketDI } from '../../src/apps/di/ticket/ticket.di'

const testContainer = createContainer({ injectionMode: 'PROXY', strict: true })
registerTicketDI(testContainer)
testContainer.register({
	userAuthorizationService: asFunction(() => ({ getUserPermissionNames: jest.fn() })).transient(),
	unidadRepository: asFunction(() => ({ searchAll: jest.fn() })).transient(),
	userRepository: asFunction(() => ({ findById: jest.fn() })).transient(),
	ticketCatalogRepository: asFunction(() => ({ findTemplateById: jest.fn() })).transient(),
	employeeRepository: asFunction(() => ({ findById: jest.fn() })).transient(),
	notificationMailer: asFunction(() => ({ send: jest.fn() })).transient(),
	logger: asFunction(() => ({ info: jest.fn(), debug: jest.fn(), error: jest.fn() })).transient()
})

jest.doMock('../../src/apps/di/container', () => ({
	container: testContainer
}))

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { register: registerTicketRoutes } = require('../../src/apps/routes/ticket/ticket.route') as {
	register: (router: Router) => void
}

describe('Tickets routes & Awilix DI integration', () => {
	it('resolves all Ticket controllers from strict Awilix container and mounts all 21 endpoints', () => {
		const router = Router()
		expect(() => registerTicketRoutes(router)).not.toThrow()

		const registeredRoutes = (router.stack as Array<{ route?: { path: string; methods: Record<string, boolean> } }>)
			.filter(layer => layer.route)
			.map(layer => ({
				path: layer.route!.path,
				methods: Object.keys(layer.route!.methods).filter(m => layer.route!.methods[m])
			}))

		expect(registeredRoutes).toEqual(
			expect.arrayContaining([
				{ path: '/tickets', methods: ['get'] },
				{ path: '/tickets', methods: ['post'] },
				{ path: '/tickets/:id', methods: ['get'] },
				{ path: '/tickets/:id', methods: ['patch'] },
				{ path: '/tickets/:id/claim', methods: ['post'] },
				{ path: '/tickets/:id/assign', methods: ['post'] },
				{ path: '/tickets/:id/pause', methods: ['post'] },
				{ path: '/tickets/:id/resume', methods: ['post'] },
				{ path: '/tickets/:id/redirect', methods: ['post'] },
				{ path: '/tickets/:id/cancel-and-clone', methods: ['post'] },
				{ path: '/tickets/:id/resolve', methods: ['post'] },
				{ path: '/tickets/:id/reopen', methods: ['post'] },
				{ path: '/tickets/:id/close', methods: ['post'] },
				{ path: '/tickets/:id/cancel', methods: ['post'] },
				{ path: '/tickets/:id/approve', methods: ['post'] },
				{ path: '/tickets/:id/reject', methods: ['post'] },
				{ path: '/tickets/:id/csat', methods: ['post'] },
				{ path: '/tickets/:id/comments', methods: ['post'] },
				{ path: '/tickets/:id/attachments', methods: ['post'] },
				{ path: '/tickets/:id/attachments/:attachmentId/download', methods: ['get'] },
				{ path: '/tickets/:id/checklist/:itemId', methods: ['patch'] }
			])
		)
	})
})

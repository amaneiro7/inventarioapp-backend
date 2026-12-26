import { asFunction, createContainer } from 'awilix'
import { Router } from 'express'
import { register as registerImportDI } from '../../src/apps/di/import/import.di'

const testContainer = createContainer({ injectionMode: 'PROXY', strict: true })
registerImportDI(testContainer)
testContainer.register({
	deviceCreator: asFunction(() => ({ run: jest.fn() })).transient(),
	deviceUpdater: asFunction(() => ({ run: jest.fn() })).transient()
})

jest.doMock('../../src/apps/di/container', () => ({
	container: testContainer
}))

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { register: registerImportRoutes } = require('../../src/apps/routes/import/import.route') as {
	register: (router: Router) => void
}

describe('Import routes & Awilix DI integration', () => {
	it('resolves all Import controllers from strict Awilix container and mounts all /imports/* endpoints', () => {
		const router = Router()
		expect(() => registerImportRoutes(router)).not.toThrow()

		const registeredRoutes = (router.stack as Array<{ route?: { path: string; methods: Record<string, boolean> } }>)
			.filter(layer => layer.route)
			.map(layer => ({
				path: layer.route!.path,
				methods: Object.keys(layer.route!.methods).filter(m => layer.route!.methods[m])
			}))

		expect(registeredRoutes).toEqual(
			expect.arrayContaining([
				{ path: '/imports/devices/preview', methods: ['post'] },
				{ path: '/imports/devices/apply', methods: ['post'] },
				{ path: '/imports/aliases', methods: ['get'] },
				{ path: '/imports/aliases', methods: ['post'] },
				{ path: '/imports/aliases/:id', methods: ['delete'] }
			])
		)
	})
})

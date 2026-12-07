import { Router } from 'express'
import { resolve } from 'node:path'
import { globSync } from 'glob'
import { config } from '../../Contexts/Shared/infrastructure/config'
import type { Express } from 'express'

export function registerRoutes({ express }: { express: Express }) {
	const router = Router()
	express.use(config.baseApiUrl, router)
	const isProduction = config.isProd
	const routePath = isProduction ? 'dist/src/**/*.route.js' : 'src/**/*.route.ts'
	const routes = globSync(routePath)
	for (const route of routes) {
		register(route, router)
	}
}

function register(routePath: string, router: Router) {
	// eslint-disable-next-line @typescript-eslint/no-require-imports
	const route = require(resolve(process.cwd(), routePath))
	route.register(router)
}

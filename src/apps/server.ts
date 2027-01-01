import express, { json, urlencoded, type Request, type Response } from 'express'
import * as http from 'node:http'
import * as os from 'node:os' // Importar el módulo os para obtener el hostname
import swaggerUi from 'swagger-ui-express'
import cookieParser from 'cookie-parser'
import cors from 'cors'
import responseTime from 'response-time'
import { config } from '../Contexts/Shared/infrastructure/config'
import { options } from './Middleware/cors'
import { limiter } from './Middleware/rateLimit'
import { morganLog } from './Middleware/morgan'
import { security } from './Middleware/security'
import { errorHandler } from './Middleware/errorHandler'
import { registerRoutes } from './routes'
import { swaggerSpec } from './Middleware/swagger'
import { container } from './di/container'
import { SharedDependencies } from './di/shared.di'
import { type HealthGetController } from './controllers/shared/health.get.controller'
import type { Logger } from '../Contexts/Shared/domain/Logger'

export class Server {
	readonly port: string
	private readonly logger: Logger
	private express: express.Express
	httpServer?: http.Server

	constructor({ logger, port }: { port: string; logger: Logger }) {
		this.logger = logger
		this.port = port
		this.express = express()
		// Express 5 usa 'simple' por defecto; 'extended' (qs) es requerido para parsear filters[0][field]=...
		this.express.set('query parser', 'extended')
		this.configureTrustProxy()
		this.express.disable('x-powered-by')

		this.express.use(json())
		this.express.use(urlencoded({ extended: true }))

		// Middlewares de seguridad y rendimiento
		this.express.use(security)

		this.express.use(limiter)
		this.express.use(responseTime())
		this.express.use(morganLog)
		this.express.use(cors(options))
		this.express.use(cookieParser())

		this.express.get('/', (req: Request, res: Response) => {
			res.send('Servidor de Inventario funcionando correctamente')
		})

		const healthController: HealthGetController = container.resolve(SharedDependencies.HealthGetController)
		this.express.get('/health', healthController.run.bind(healthController))

		if (config.enableSwagger) {
			this.express.use('/api/v1/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec))
		}
		registerRoutes({ express: this.express })

		this.express.use(errorHandler(this.logger))
	}

	private configureTrustProxy(): void {
		const trustProxyRaw = config.trustProxy || '1'

		// Convertir a booleano si es necesario
		if (trustProxyRaw === 'true') {
			this.express.set('trust proxy', true)
			return
		}
		if (trustProxyRaw === 'false') {
			this.express.set('trust proxy', false)
			return
		}

		// Si es un número (hops), convertirlo. Si es un string (IPs), dejarlo como está.
		const trustProxyValue = isNaN(Number(trustProxyRaw)) ? trustProxyRaw : Number(trustProxyRaw)
		this.express.set('trust proxy', trustProxyValue)
	}

	private async startHTTP(): Promise<void> {
		const hostname = os.hostname() // Obtener el hostname del sistema
		await new Promise<void>(resolve => {
			const env = this.express.get('env') as string
			this.httpServer = this.express.listen(this.port, () => {
				this.logger.info(
					`Aplicación Inventario Backend ejecutándose en http://${hostname}:${this.port} en modo ${env} (HTTP)`
				)
				this.logger.info(
					'El servidor está listo para recibir conexiones internas (detrás de un proxy inverso).'
				)
				this.logger.info('Presione CTRL-C para detener')
				resolve()
			})
		})
	}

	async listen(): Promise<void> {
		await this.startHTTP()
	}

	getHTTPServer(): Server['httpServer'] {
		return this.httpServer
	}

	async stop(): Promise<void> {
		await new Promise<void>((resolve, reject) => {
			if (this.httpServer != null) {
				this.httpServer.close(error => {
					if (error != null) {
						reject(error)

						return
					}

					resolve()
				})
			} else {
				resolve()
			}
		})
	}
}

import { MongoClient } from 'mongodb'
import MongoConfig from './MongoConfig'
import { Logger } from '../../../domain/Logger'

const TIMEOUT = 3000
const MAX_RETRIES = 5
const RETRY_DELAY_MS = 5000 // 5 segundos

export class MongoClientFactory {
	private static clients: { [key: string]: MongoClient } = {}

	static async createClient({
		contextName,
		config,
		logger
	}: {
		contextName: string
		config: MongoConfig
		logger: Logger
	}): Promise<MongoClient> {
		let client = MongoClientFactory.getClient(contextName)

		if (!client) {
			client = await MongoClientFactory.createAndConnectClient({ config, contextName, logger })

			MongoClientFactory.registerClient(client, contextName)
		}

		return client
	}

	private static getClient(contextName: string): MongoClient | null {
		return MongoClientFactory.clients[contextName]
	}

	private static buildUri(config: MongoConfig): string {
		if (config.url) {
			return config.url
		}

		const host = config.host || 'localhost'
		const port = config.port || 27017
		const dbName = config.dbName || 'dev'
		const hasAuth = Boolean(config.user && config.password)

		const auth = hasAuth ? `${encodeURIComponent(config.user!)}:${encodeURIComponent(config.password!)}@` : ''

		// En Docker, los usuarios root creados por MONGO_INITDB_ROOT_USERNAME se crean en la bd 'admin'
		const authSource = hasAuth ? '?authSource=admin' : ''

		return `mongodb://${auth}${host}:${port}/${dbName}${authSource}`
	}

	private static async createAndConnectClient({
		config,
		contextName,
		logger
	}: {
		config: MongoConfig
		contextName: string
		logger: Logger
	}): Promise<MongoClient> {
		const uri = MongoClientFactory.buildUri(config)
		let lastError: unknown

		for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
			const client = new MongoClient(uri, {
				ignoreUndefined: true,
				serverSelectionTimeoutMS: TIMEOUT,
				connectTimeoutMS: TIMEOUT
			})
			try {
				await client.connect()
				logger.info(
					`Conexión a MongoDB exitosa para "${contextName}" (${config.host || 'localhost'}:${config.port || 27017}/${config.dbName || 'dev'})`
				)
				return client
			} catch (error) {
				lastError = error
				await client.close().catch(() => {})

				logger.error(
					`[Intento ${attempt + 1}/${MAX_RETRIES}] Fallo al conectar a MongoDB para "${contextName}": ${
						error instanceof Error ? error.message : String(error)
					}`
				)

				// Si no es el último intento, esperar antes de reintentar
				if (attempt + 1 < MAX_RETRIES) {
					logger.info(`Reintentando conexión en ${RETRY_DELAY_MS / 1000}s...`)
					await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS))
				}
			}
		}
		const safeHost = config.host || 'localhost'
		const safePort = config.port || 27017
		const safeDb = config.dbName || 'dev'
		const safeUser = config.user || 'sin usuario'
		const errorMessage = lastError instanceof Error ? lastError.message : String(lastError)

		logger.error(
			`[MongoClientFactory ERROR] Falló la conexión a MongoDB para contexto "${contextName}":\n` +
				`  ➜ Host: ${safeHost}:${safePort}\n` +
				`  ➜ Database: ${safeDb}\n` +
				`  ➜ User: ${safeUser}\n` +
				`  ➜ Causa: ${errorMessage}\n` +
				`  ➜ Verifique si el contenedor de Mongo está arriba y si las credenciales en .env son correctas.`
		)

		throw new Error(`[MongoDB Connection Failed - ${contextName}]: ${errorMessage}`)
	}

	private static registerClient(client: MongoClient, contextName: string): void {
		MongoClientFactory.clients[contextName] = client
	}
}

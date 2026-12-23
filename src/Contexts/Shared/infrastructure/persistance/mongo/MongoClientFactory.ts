import { MongoClient } from 'mongodb'
import MongoConfig from './MongoConfig'
import { Logger } from '../../../domain/Logger'

const TIMEOUT_MS = 3000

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

		const host = config.host || '127.0.0.1'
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
		const useIpv4 = !config.host?.includes(':')
		const client = new MongoClient(uri, {
			ignoreUndefined: true,
			serverSelectionTimeoutMS: TIMEOUT_MS,
			connectTimeoutMS: TIMEOUT_MS,
			...(useIpv4 ? { family: 4 } : {})
		})

		try {
			await client.connect()
			logger.info(
				`Conexión a MongoDB exitosa para "${contextName}" (${config.host || '127.0.0.1'}:${config.port || 27017}/${config.dbName || 'dev'})`
			)
			return client
		} catch (error) {
			await client.close().catch(() => {})
			const safeHost = config.host || '127.0.0.1'
			const safePort = config.port || 27017
			const safeDb = config.dbName || 'dev'
			const errorMessage = error instanceof Error ? error.message : String(error)

			logger.error(
				`[MongoClientFactory] MongoDB no disponible para "${contextName}" (${safeHost}:${safePort}/${safeDb}): ${errorMessage}`
			)

			throw new Error(`[MongoDB Connection Failed - ${contextName}]: ${errorMessage}`)
		}
	}

	private static registerClient(client: MongoClient, contextName: string): void {
		MongoClientFactory.clients[contextName] = client
	}

	static async ping(contextName: string, mongoConfig: MongoConfig, logger: Logger): Promise<boolean> {
		try {
			const client = MongoClientFactory.getClient(contextName)
			if (!client) {
				const newClient = await MongoClientFactory.createClient({ contextName, config: mongoConfig, logger })
				await newClient.db().command({ ping: 1 })
				return true
			}
			await client.db().command({ ping: 1 })
			return true
		} catch {
			return false
		}
	}
}

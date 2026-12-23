import { config } from '../infrastructure/config'
import { sequelize } from '../infrastructure/persistance/Sequelize/SequelizeConfig'
import { MongoClientFactory } from '../infrastructure/persistance/mongo/MongoClientFactory'
import { type RedisRepository } from '../infrastructure/persistance/Redis/RedisRepository'
import { type RabbitMqConnection } from '../infrastructure/event/rabbitmq/RabbitMqConnection'
import { type Logger } from '../domain/Logger'

export type ServiceHealthState = 'up' | 'down' | 'disabled'

export interface HealthCheckReport {
	status: 'ok' | 'degraded' | 'error'
	timestamp: string
	uptimeSeconds: number
	services: {
		postgres: ServiceHealthState
		redis: ServiceHealthState
		rabbitmq: ServiceHealthState
		mongo: ServiceHealthState
	}
}

export interface HealthCheckResult {
	httpStatus: number
	report: HealthCheckReport
}

export interface HealthProbes {
	checkPostgres: () => Promise<boolean>
	checkRedis: () => Promise<boolean>
	checkRabbitMq: () => boolean
	checkMongo: () => Promise<ServiceHealthState>
}

export class HealthCheckService {
	private readonly probes: HealthProbes

	constructor(
		{
			cacheRepository,
			rabbitMqConnection,
			logger
		}: {
			cacheRepository?: RedisRepository
			rabbitMqConnection?: RabbitMqConnection
			logger?: Logger
		} = {},
		probes?: Partial<HealthProbes>
	) {
		this.probes = {
			checkPostgres:
				probes?.checkPostgres ??
				(async () => {
					try {
						await sequelize.authenticate()
						return true
					} catch {
						return false
					}
				}),
			checkRedis:
				probes?.checkRedis ??
				(async () => {
					if (!cacheRepository) return false
					return cacheRepository.ping()
				}),
			checkRabbitMq:
				probes?.checkRabbitMq ??
				(() => {
					return rabbitMqConnection ? rabbitMqConnection.isConnected() : false
				}),
			checkMongo:
				probes?.checkMongo ??
				(async () => {
					if (!config.mongo.failoverEnabled) {
						return 'disabled'
					}
					if (!logger) {
						return 'down'
					}
					const ok = await MongoClientFactory.ping('shared', config.mongo, logger)
					return ok ? 'up' : 'down'
				})
		}
	}

	async run(): Promise<HealthCheckResult> {
		const [postgresOk, redisOk, mongoState] = await Promise.all([
			this.probes.checkPostgres(),
			this.probes.checkRedis(),
			this.probes.checkMongo()
		])
		const rabbitOk = this.probes.checkRabbitMq()

		const services = {
			postgres: (postgresOk ? 'up' : 'down') as ServiceHealthState,
			redis: (redisOk ? 'up' : 'down') as ServiceHealthState,
			rabbitmq: (rabbitOk ? 'up' : 'down') as ServiceHealthState,
			mongo: mongoState
		}

		let status: HealthCheckReport['status'] = 'ok'
		if (!postgresOk) {
			status = 'error'
		} else if (!redisOk || !rabbitOk || mongoState === 'down') {
			status = 'degraded'
		}

		return {
			httpStatus: postgresOk ? 200 : 503,
			report: {
				status,
				timestamp: new Date().toISOString(),
				uptimeSeconds: Math.floor(process.uptime()),
				services
			}
		}
	}
}

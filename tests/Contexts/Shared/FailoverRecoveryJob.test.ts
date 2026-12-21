import { type DomainEventFailoverPublisher } from '../../../src/Contexts/Shared/infrastructure/event/DomainEventFailoverPublisher/DomainEventFailoverPublisher'
import { FailoverRecoveryJob } from '../../../src/Contexts/Shared/infrastructure/event/DomainEventFailoverPublisher/FailoverRecoveryJob'
import { type RabbitMqConnection } from '../../../src/Contexts/Shared/infrastructure/event/rabbitmq/RabbitMqConnection'
import { type RabbitMqEventBus } from '../../../src/Contexts/Shared/infrastructure/event/rabbitmq/RabbitMqEventBus'
import { type Logger } from '../../../src/Contexts/Shared/domain/Logger'

describe('FailoverRecoveryJob resilience', () => {
	it('should handle MongoDB connection errors gracefully without throwing or stopping execution', async () => {
		const failoverPublisher = {
			consume: jest.fn().mockRejectedValue(new Error('MongoServerSelectionError: timed out')),
			remove: jest.fn()
		} as unknown as jest.Mocked<DomainEventFailoverPublisher>

		const eventBus = {
			republishFailoverEvent: jest.fn()
		} as unknown as jest.Mocked<RabbitMqEventBus>

		const rabbitMqConnection = {
			isConnected: jest.fn().mockReturnValue(true)
		} as unknown as jest.Mocked<RabbitMqConnection>

		const logger = {
			info: jest.fn(),
			error: jest.fn(),
			debug: jest.fn()
		} as unknown as jest.Mocked<Logger>

		const job = new FailoverRecoveryJob({
			failoverPublisher,
			eventBus,
			rabbitMqConnection,
			logger
		})

		await expect(job.processPendingEvents()).resolves.toBeUndefined()
		expect(logger.error).toHaveBeenCalledTimes(1)

		await expect(job.processPendingEvents()).resolves.toBeUndefined()
		expect(logger.debug).toHaveBeenCalledTimes(1)
	})
})

import { type ConsumeMessage } from 'amqplib'
import { RabbitMQConsumer } from '../../../src/Contexts/Shared/infrastructure/event/rabbitmq/RabbitMQConsumer'
import { type DomainEventDeserializer } from '../../../src/Contexts/Shared/infrastructure/event/DomainEventDeserializer'
import { type DomainEventSubscriber } from '../../../src/Contexts/Shared/domain/event/DomainEventSubscriber'
import { type DomainEvent } from '../../../src/Contexts/Shared/domain/event/DomainEvent'
import { type RabbitMqConnection } from '../../../src/Contexts/Shared/infrastructure/event/rabbitmq/RabbitMqConnection'
import { type Logger } from '../../../src/Contexts/Shared/domain/Logger'

describe('RabbitMQConsumer', () => {
	const buildMessage = (): ConsumeMessage =>
		({
			content: Buffer.from(JSON.stringify({ data: { id: 'evt-1', type: 'test.event' } })),
			properties: { headers: {} }
		}) as unknown as ConsumeMessage

	it('should ack message when subscriber succeeds', async () => {
		const connection = {
			ack: jest.fn(),
			retry: jest.fn(),
			deadLetter: jest.fn()
		} as unknown as jest.Mocked<RabbitMqConnection>
		const consumer = new RabbitMQConsumer({
			subscriber: { on: jest.fn().mockResolvedValue(undefined) } as unknown as DomainEventSubscriber<DomainEvent>,
			deserializer: { deserialize: jest.fn().mockReturnValue({}) } as unknown as DomainEventDeserializer,
			connection,
			queueName: 'test.queue',
			exchange: 'test.exchange',
			maxRetries: 3,
			logger: { error: jest.fn(), info: jest.fn(), warn: jest.fn(), debug: jest.fn() } as unknown as Logger
		})

		const msg = buildMessage()
		await consumer.onMessage(msg)

		expect(connection.ack).toHaveBeenCalledWith(msg)
		expect(connection.retry).not.toHaveBeenCalled()
	})

	it('should NOT ack message when retry/deadLetter fails, preventing silent message loss', async () => {
		const connection = {
			ack: jest.fn(),
			retry: jest.fn().mockRejectedValue(new Error('channel closed')),
			deadLetter: jest.fn()
		} as unknown as jest.Mocked<RabbitMqConnection>
		const logger = { error: jest.fn(), info: jest.fn(), warn: jest.fn(), debug: jest.fn() } as unknown as Logger
		const consumer = new RabbitMQConsumer({
			subscriber: {
				on: jest.fn().mockRejectedValue(new Error('subscriber failed'))
			} as unknown as DomainEventSubscriber<DomainEvent>,
			deserializer: { deserialize: jest.fn().mockReturnValue({}) } as unknown as DomainEventDeserializer,
			connection,
			queueName: 'test.queue',
			exchange: 'test.exchange',
			maxRetries: 3,
			logger
		})

		const msg = buildMessage()
		await expect(consumer.onMessage(msg)).resolves.toBeUndefined()

		expect(connection.retry).toHaveBeenCalledTimes(1)
		expect(connection.ack).not.toHaveBeenCalled()
		expect(logger.error).toHaveBeenCalledTimes(2)
	})
})

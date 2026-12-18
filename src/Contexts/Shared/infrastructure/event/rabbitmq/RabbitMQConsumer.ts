import type { ConsumeMessage } from 'amqplib'
import type { DomainEvent } from '../../../domain/event/DomainEvent'
import type { DomainEventSubscriber } from '../../../domain/event/DomainEventSubscriber'
import type { DomainEventDeserializer } from '../DomainEventDeserializer'
import type { RabbitMqConnection } from './RabbitMqConnection'
import { Logger } from '../../../domain/Logger'

export class RabbitMQConsumer {
	private subscriber: DomainEventSubscriber<DomainEvent>
	private deserializer: DomainEventDeserializer
	private connection: RabbitMqConnection
	private maxRetries: number
	private queueName: string
	private exchange: string
	private logger: Logger

	constructor(params: {
		subscriber: DomainEventSubscriber<DomainEvent>
		deserializer: DomainEventDeserializer
		connection: RabbitMqConnection
		queueName: string
		exchange: string
		maxRetries: number
		logger: Logger
	}) {
		this.subscriber = params.subscriber
		this.deserializer = params.deserializer
		this.connection = params.connection
		this.maxRetries = params.maxRetries
		this.queueName = params.queueName
		this.exchange = params.exchange
		this.logger = params.logger
	}

	async onMessage(message: ConsumeMessage) {
		const content = message.content.toString()

		try {
			const domainEvent = this.deserializer.deserialize(content)
			await this.subscriber.on(domainEvent)
			this.connection.ack(message)
		} catch (error) {
			this.logger.error(
				`[RabbitMQConsumer Error] Falló el suscriptor ${this.subscriber.constructor.name}: ${error}`
			)
			try {
				await this.handleError(message)
				this.connection.ack(message)
			} catch (handleErrorFailure) {
				this.logger.error(
					`[RabbitMQConsumer Error] No se pudo enviar a retry/DLQ en ${this.queueName}; el mensaje permanece sin ack: ${handleErrorFailure}`
				)
			}
		}
	}

	private async handleError(message: ConsumeMessage) {
		if (this.hasBeenRedeliveredTooMuch(message)) {
			await this.deadLetter(message)
		} else {
			await this.retry(message)
		}
	}

	private async retry(message: ConsumeMessage) {
		await this.connection.retry(message, this.queueName, this.exchange)
	}

	private async deadLetter(message: ConsumeMessage) {
		await this.connection.deadLetter(message, this.queueName, this.exchange)
	}

	private hasBeenRedeliveredTooMuch(message: ConsumeMessage) {
		if (this.hasBeenRedelivered(message)) {
			const count = parseInt(message?.properties?.headers?.['redelivery_count'])
			return count >= this.maxRetries
		}
		return false
	}

	private hasBeenRedelivered(message: ConsumeMessage) {
		return message?.properties?.headers?.['redelivery_count'] !== undefined
	}
}

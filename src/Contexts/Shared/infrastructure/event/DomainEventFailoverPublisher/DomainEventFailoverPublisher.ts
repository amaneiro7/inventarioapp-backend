import { Collection, MongoClient } from 'mongodb'
import { DomainEventJsonSerializer } from '../DomainEventjsonSerializer'
import type { DomainEvent } from '../../../domain/event/DomainEvent'
import type { DomainEventDeserializer } from '../DomainEventDeserializer'

export class DomainEventFailoverPublisher {
	static collectionName = 'DomainEvents'
	private client?: Promise<MongoClient>
	private clientFactory?: () => Promise<MongoClient>
	private deserializer?: DomainEventDeserializer
	private indexEnsured = false

	constructor({
		client,
		clientFactory,
		deserializer
	}: {
		client?: Promise<MongoClient>
		clientFactory?: () => Promise<MongoClient>
		deserializer?: DomainEventDeserializer
	}) {
		this.client = client
		this.client?.catch(() => {})
		this.clientFactory = clientFactory
		this.deserializer = deserializer
	}

	protected async collection(): Promise<Collection> {
		if (!this.client) {
			if (!this.clientFactory) {
				throw new Error('MongoDB client or clientFactory has not been configured')
			}
			this.client = this.clientFactory()
			this.client.catch(() => {})
		}

		let mongoClient: MongoClient
		try {
			mongoClient = await this.client
		} catch (error) {
			// Permitir reintentar la conexión si MongoDB estaba caído en el arranque o en un fallo previo
			if (this.clientFactory) {
				this.client = undefined
			}
			throw error
		}

		const collection = mongoClient.db().collection(DomainEventFailoverPublisher.collectionName)
		if (!this.indexEnsured) {
			this.indexEnsured = true
			await collection.createIndex({ eventId: 1 }, { unique: true }).catch(() => {
				this.indexEnsured = false
			})
		}
		return collection
	}

	setDeserializer(deserializer: DomainEventDeserializer) {
		this.deserializer = deserializer
	}

	async publish(event: DomainEvent): Promise<void> {
		const collection = await this.collection()

		const eventSerialized = DomainEventJsonSerializer.serialize(event)
		const options = { upsert: true }
		const update = { $set: { eventId: event.eventId, event: eventSerialized } }

		await collection.updateOne({ eventId: event.eventId }, update, options)
	}

	async consume(): Promise<Array<DomainEvent>> {
		const collection = await this.collection()
		const documents = await collection.find().limit(200).toArray()
		if (!this.deserializer) {
			throw new Error('Deserializer has not been set yet')
		}

		const events: Array<DomainEvent> = []
		for (const document of documents) {
			try {
				const deserialized = this.deserializer.deserialize(document.event)
				if (deserialized) {
					events.push(deserialized)
				}
			} catch (error) {
				console.error(
					`[DomainEventFailoverPublisher] Evento corrupto o sin deserializador (${document?.eventId ?? 'unknown'}): ${error}`
				)
			}
		}

		return events
	}

	async remove(eventId: string): Promise<void> {
		const collection = await this.collection()
		await collection.deleteOne({ eventId })
	}
}

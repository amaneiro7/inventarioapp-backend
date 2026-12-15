import { Collection, MongoClient } from 'mongodb'
import { DomainEventJsonSerializer } from '../DomainEventjsonSerializer'
import type { DomainEvent } from '../../../domain/event/DomainEvent'
import type { DomainEventDeserializer } from '../DomainEventDeserializer'

export class DomainEventFailoverPublisher {
	static collectionName = 'DomainEvents'
	private client: Promise<MongoClient>
	private deserializer?: DomainEventDeserializer

	constructor({ client, deserializer }: { client: Promise<MongoClient>; deserializer?: DomainEventDeserializer }) {
		this.client = client
		this.client.catch(() => {})
		this.deserializer = deserializer
	}

	protected async collection(): Promise<Collection> {
		return (await this.client).db().collection(DomainEventFailoverPublisher.collectionName)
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

		const events = documents.map(document => this.deserializer!.deserialize(document.event))

		return events.filter(Boolean) as Array<DomainEvent>
	}

	async remove(eventId: string): Promise<void> {
		const collection = await this.collection()
		await collection.deleteOne({ eventId })
	}
}

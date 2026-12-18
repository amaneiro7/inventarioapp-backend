import { LocationCreatedDomainEvent } from '../domain/event/LocationCreatedDomainEvent'
import { LocationUpdatedDomainEvent } from '../domain/event/LocationUpdatedDomainEvent'
import { LocationRenamedDomainEvent } from '../domain/event/LocationRenamedDomainEvent'
import { CityUpdatedDomainEvent } from '../../City/domain/event/CityUpdatedDomainEvent'
import { SiteUpdatedDomainEvent } from '../../Site/domain/event/SiteUpdatedDomainEvent'
import { RegionUpdatedDomainEvent } from '../../Region/domain/events/RegionUpdatedDomainEvent'
import { ISPLinkUpdatedDomainEvent } from '../../ISPLinks/domain/event/ISPLinkUpdatedDomainEvent'
import type { DomainEventClass } from '../../../Shared/domain/event/DomainEvent'
import type { DomainEventSubscriber } from '../../../Shared/domain/event/DomainEventSubscriber'
import type { CacheInvalidator } from '../../../Shared/domain/repository/CacheInvalidator'

export class InvalidateLocationCacheOnLocationChanged implements DomainEventSubscriber<
	| LocationCreatedDomainEvent
	| LocationUpdatedDomainEvent
	| LocationRenamedDomainEvent
	| SiteUpdatedDomainEvent
	| CityUpdatedDomainEvent
	| RegionUpdatedDomainEvent
	| ISPLinkUpdatedDomainEvent
> {
	private readonly invalidator: CacheInvalidator

	constructor({ locationRepository }: { locationRepository: CacheInvalidator }) {
		this.invalidator = locationRepository
	}

	async on(
		event:
			| LocationCreatedDomainEvent
			| LocationUpdatedDomainEvent
			| LocationRenamedDomainEvent
			| SiteUpdatedDomainEvent
			| CityUpdatedDomainEvent
			| RegionUpdatedDomainEvent
			| ISPLinkUpdatedDomainEvent
	): Promise<void> {
		if (event instanceof LocationRenamedDomainEvent) {
			await this.invalidator.invalidate({
				id: event.aggregateId,
				key: event.aggregateId,
				name: event.newName,
				oldName: event.oldName
			})
		} else if (event instanceof LocationUpdatedDomainEvent) {
			const { changes } = event
			const nameChange = changes.find(change => change.field === 'name')
			await this.invalidator.invalidate({
				id: event.aggregateId,
				key: event.aggregateId,
				name: nameChange?.newValue as string | undefined,
				oldName: nameChange?.oldValue as string | undefined
			})
		} else if (event instanceof LocationCreatedDomainEvent) {
			await this.invalidator.invalidate({
				id: event.aggregateId,
				key: event.aggregateId,
				name: event.name
			})
		} else {
			await this.invalidator.invalidate()
		}
	}

	subscribedTo(): DomainEventClass[] {
		return [
			LocationCreatedDomainEvent,
			LocationUpdatedDomainEvent,
			LocationRenamedDomainEvent,
			SiteUpdatedDomainEvent,
			CityUpdatedDomainEvent,
			RegionUpdatedDomainEvent,
			ISPLinkUpdatedDomainEvent
		]
	}
}

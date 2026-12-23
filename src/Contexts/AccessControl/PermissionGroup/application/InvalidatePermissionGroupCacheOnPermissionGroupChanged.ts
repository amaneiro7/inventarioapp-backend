import { PermissionGroupCreatedDomainEvent } from '../domain/event/PermissionGroupCreatedDomainEvent'
import { PermissionGroupUpdatedDomainEvent } from '../domain/event/PermissionGroupUpdatedDomainEvent'
import { type DomainEventClass } from '../../../Shared/domain/event/DomainEvent'
import { type DomainEventSubscriber } from '../../../Shared/domain/event/DomainEventSubscriber'
import { type CacheInvalidator } from '../../../Shared/domain/repository/CacheInvalidator'
import { type UserAuthorizationService } from '../../AccessPolicy/application/UserAuthorizationService'

export class InvalidatePermissionGroupCacheOnPermissionGroupChanged implements DomainEventSubscriber<
	PermissionGroupCreatedDomainEvent | PermissionGroupUpdatedDomainEvent
> {
	private readonly invalidator: CacheInvalidator
	private readonly userAuthorizationService?: UserAuthorizationService

	constructor({
		permissionGroupRepository,
		userAuthorizationService
	}: {
		permissionGroupRepository: CacheInvalidator
		userAuthorizationService?: UserAuthorizationService
	}) {
		this.invalidator = permissionGroupRepository
		this.userAuthorizationService = userAuthorizationService
	}

	async on(event: PermissionGroupCreatedDomainEvent | PermissionGroupUpdatedDomainEvent): Promise<void> {
		if (event instanceof PermissionGroupUpdatedDomainEvent) {
			const { changes } = event
			const name = changes.find(change => change.field === 'name')?.oldValue as string
			await Promise.all([
				this.invalidator.invalidate({
					id: event.aggregateId,
					key: event.aggregateId,
					name
				}),
				this.userAuthorizationService?.invalidate()
			])
		} else if (event instanceof PermissionGroupCreatedDomainEvent) {
			await Promise.all([
				this.invalidator.invalidate({
					id: event.aggregateId,
					key: event.aggregateId,
					name: event.body.name
				}),
				this.userAuthorizationService?.invalidate()
			])
		} else {
			await Promise.all([this.invalidator.invalidate(), this.userAuthorizationService?.invalidate()])
		}
	}

	subscribedTo(): DomainEventClass[] {
		return [PermissionGroupCreatedDomainEvent, PermissionGroupUpdatedDomainEvent]
	}
}

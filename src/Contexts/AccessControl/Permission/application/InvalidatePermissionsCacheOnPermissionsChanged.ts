import { PermissionCacheInvalidator } from '../domain/repository/PermissionCacheInvalidator'
import { PermissionCreatedDomainEvent } from '../domain/event/PermissionCreatedDomainEvent'
import { PermissionRemovedDomainEvent } from '../domain/event/PermissionRemovedDomainEvent'
import { type DomainEventClass } from '../../../Shared/domain/event/DomainEvent'
import { type DomainEventSubscriber } from '../../../Shared/domain/event/DomainEventSubscriber'
import { type UserAuthorizationService } from '../../AccessPolicy/application/UserAuthorizationService'

export class InvalidatePermissionCacheOnPermissionChanged implements DomainEventSubscriber<
	PermissionCreatedDomainEvent | PermissionRemovedDomainEvent
> {
	private readonly invalidator: PermissionCacheInvalidator
	private readonly userAuthorizationService?: UserAuthorizationService

	constructor({
		permissionRepository,
		userAuthorizationService
	}: {
		permissionRepository: PermissionCacheInvalidator
		userAuthorizationService?: UserAuthorizationService
	}) {
		this.invalidator = permissionRepository
		this.userAuthorizationService = userAuthorizationService
	}

	async on(event: PermissionCreatedDomainEvent | PermissionRemovedDomainEvent): Promise<void> {
		if (event instanceof PermissionCreatedDomainEvent) {
			await Promise.all([
				this.invalidator.invalidate({
					id: event.aggregateId,
					key: event.aggregateId,
					name: event.name
				}),
				this.userAuthorizationService?.invalidate()
			])
		} else {
			await Promise.all([
				this.invalidator.invalidate({
					id: event.aggregateId,
					key: event.aggregateId
				}),
				this.userAuthorizationService?.invalidate()
			])
		}
	}

	subscribedTo(): DomainEventClass[] {
		return [PermissionCreatedDomainEvent, PermissionRemovedDomainEvent]
	}
}

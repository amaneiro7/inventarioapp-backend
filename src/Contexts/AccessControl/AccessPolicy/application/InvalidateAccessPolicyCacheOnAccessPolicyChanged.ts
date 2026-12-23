import { AccessPolicyCreatedDomainEvent } from '../domain/event/AccessPolicyCreatedDomainEvent'
import { AccessPolicyUpdatedDomainEvent } from '../domain/event/AccessPolicyUpdatedDomainEvent'
import { PermissionGroupUpdatedDomainEvent } from '../../PermissionGroup/domain/event/PermissionGroupUpdatedDomainEvent'
import { AccessPolicyRemovedDomainEvent } from '../domain/event/AccessPolicyRemovedDomainEvent'
import { type DomainEventClass } from '../../../Shared/domain/event/DomainEvent'
import { type DomainEventSubscriber } from '../../../Shared/domain/event/DomainEventSubscriber'
import { type CacheInvalidator } from '../../../Shared/domain/repository/CacheInvalidator'
import { type UserAuthorizationService } from './UserAuthorizationService'

export class InvalidateAccessPolicyCacheOnAccessPolicyChanged implements DomainEventSubscriber<
	| AccessPolicyCreatedDomainEvent
	| AccessPolicyUpdatedDomainEvent
	| AccessPolicyRemovedDomainEvent
	| PermissionGroupUpdatedDomainEvent
> {
	private readonly invalidator: CacheInvalidator
	private readonly userAuthorizationService?: UserAuthorizationService

	constructor({
		accessPolicyRepository,
		userAuthorizationService
	}: {
		accessPolicyRepository: CacheInvalidator
		userAuthorizationService?: UserAuthorizationService
	}) {
		this.invalidator = accessPolicyRepository
		this.userAuthorizationService = userAuthorizationService
	}

	async on(
		event:
			| AccessPolicyCreatedDomainEvent
			| AccessPolicyUpdatedDomainEvent
			| AccessPolicyRemovedDomainEvent
			| PermissionGroupUpdatedDomainEvent
	): Promise<void> {
		const isAccessPolicyEvent =
			event instanceof AccessPolicyCreatedDomainEvent ||
			event instanceof AccessPolicyUpdatedDomainEvent ||
			event instanceof AccessPolicyRemovedDomainEvent

		// Si es AccessPolicy, invalidamos específico y la caché de autorización resuelta
		await Promise.all([
			this.invalidator.invalidate(isAccessPolicyEvent ? event.aggregateId : undefined),
			this.userAuthorizationService?.invalidate()
		])
	}

	subscribedTo(): DomainEventClass[] {
		return [
			AccessPolicyCreatedDomainEvent,
			AccessPolicyUpdatedDomainEvent,
			AccessPolicyRemovedDomainEvent,
			PermissionGroupUpdatedDomainEvent
		]
	}
}

import { DomainEvent } from '../../../../../Shared/domain/event/DomainEvent'

/**
 * @description Defines the attributes for the MigrationRuleOperatingSystemRemovedDomainEvent.
 */
type MigrationRuleOperatingSystemRemovedDomainEventAttributes = {
	readonly operatingSystemId: string
}

/**
 * @description Represents the domain event triggered when an Operating System is removed from a MigrationRule.
 */
export class MigrationRuleOperatingSystemRemovedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'migration_rule.operating_system_removed'

	readonly operatingSystemId: string

	constructor({
		aggregateId,
		operatingSystemId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		operatingSystemId: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: MigrationRuleOperatingSystemRemovedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.operatingSystemId = operatingSystemId
	}

	toPrimitives(): MigrationRuleOperatingSystemRemovedDomainEventAttributes {
		return {
			operatingSystemId: this.operatingSystemId
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: MigrationRuleOperatingSystemRemovedDomainEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		const { aggregateId, attributes, eventId, occurredOn } = params
		return new MigrationRuleOperatingSystemRemovedDomainEvent({
			aggregateId,
			operatingSystemId: attributes.operatingSystemId,
			eventId,
			occurredOn
		})
	}
}

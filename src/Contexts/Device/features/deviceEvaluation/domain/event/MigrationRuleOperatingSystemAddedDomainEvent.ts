import { DomainEvent } from '../../../../../Shared/domain/event/DomainEvent'

/**
 * @description Defines the attributes for the MigrationRuleOperatingSystemAddedDomainEvent.
 */
type MigrationRuleOperatingSystemAddedDomainEventAttributes = {
	readonly operatingSystemId: string
}

/**
 * @description Represents the domain event triggered when an Operating System is added to a MigrationRule.
 */
export class MigrationRuleOperatingSystemAddedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'migration_rule.operating_system_added'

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
		super({ eventName: MigrationRuleOperatingSystemAddedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.operatingSystemId = operatingSystemId
	}

	toPrimitives(): MigrationRuleOperatingSystemAddedDomainEventAttributes {
		return {
			operatingSystemId: this.operatingSystemId
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: MigrationRuleOperatingSystemAddedDomainEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		const { aggregateId, attributes, eventId, occurredOn } = params
		return new MigrationRuleOperatingSystemAddedDomainEvent({
			aggregateId,
			operatingSystemId: attributes.operatingSystemId,
			eventId,
			occurredOn
		})
	}
}

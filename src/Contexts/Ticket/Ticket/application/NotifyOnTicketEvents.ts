import { type DomainEvent, type DomainEventClass } from '../../../Shared/domain/event/DomainEvent'
import { type DomainEventSubscriber } from '../../../Shared/domain/event/DomainEventSubscriber'
import { type NotificationMailer } from '../../../Shared/domain/NotificationMailer'
import { type UserRepository } from '../../../User/user/domain/Repository/UserRepository'
import { TicketAssignedDomainEvent } from '../domain/event/TicketEvents'

/**
 * @class NotifyOnTicketEvents
 * @description RabbitMQ subscriber that sends email notifications when a ticket is assigned or claimed.
 * Email sending stays cleanly inactive while `MAIL_NOTIFICATIONS_ENABLED=false`.
 */
export class NotifyOnTicketEvents implements DomainEventSubscriber<TicketAssignedDomainEvent> {
	private readonly notificationMailer: NotificationMailer
	private readonly userRepository: UserRepository

	constructor({
		notificationMailer,
		userRepository
	}: {
		notificationMailer: NotificationMailer
		userRepository: UserRepository
	}) {
		this.notificationMailer = notificationMailer
		this.userRepository = userRepository
	}

	async on(event: DomainEvent): Promise<void> {
		if (!(event instanceof TicketAssignedDomainEvent) || !event.assignedToUserId) {
			return
		}

		const user = await this.userRepository.findById(event.assignedToUserId)
		const email = user?.employee?.email
		if (!email) return

		await this.notificationMailer.send({
			to: email,
			subject: `[${event.code}] Ticket asignado`,
			text: `Se te ha asignado el ticket ${event.code}.`
		})
	}

	subscribedTo(): DomainEventClass[] {
		return [TicketAssignedDomainEvent]
	}
}

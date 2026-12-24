import { type DomainEvent, type DomainEventClass } from '../../Shared/domain/event/DomainEvent'
import { type DomainEventSubscriber } from '../../Shared/domain/event/DomainEventSubscriber'
import { type NotificationMailer } from '../../Shared/domain/NotificationMailer'
import { type UserRepository } from '../../User/user/domain/Repository/UserRepository'
import { TodoClaimedDomainEvent, TodoCreatedDomainEvent } from '../domain/event/TodoEvents'

/**
 * @class NotifyOnTodoEvents
 * @description RabbitMQ subscriber prepared to send email notifications when tasks are assigned or claimed.
 * Email sending stays cleanly inactive while `MAIL_NOTIFICATIONS_ENABLED=false`.
 */
export class NotifyOnTodoEvents implements DomainEventSubscriber<TodoCreatedDomainEvent | TodoClaimedDomainEvent> {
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
		let targetUserId: string | null = null
		let subject = 'Actualización de tarea operativa TI'
		let text = ''

		if (event instanceof TodoCreatedDomainEvent) {
			if (event.isPrivate || !event.assignedTo || event.assignedTo === event.createdBy) {
				return
			}
			targetUserId = event.assignedTo
			subject = `Nueva tarea asignada: ${event.title ?? 'Tarea TI'}`
			text = `Se te ha asignado la tarea "${event.title ?? event.aggregateId}" con prioridad ${event.priority}.`
		} else if (event instanceof TodoClaimedDomainEvent) {
			targetUserId = event.claimedBy
			subject = 'Tarea tomada de la cola del equipo'
			text = `Has tomado la tarea ${event.aggregateId} en estado ${event.status}.`
		}

		if (!targetUserId) return

		const user = await this.userRepository.findById(targetUserId)
		const email = user?.employee?.email
		if (!email) return

		await this.notificationMailer.send({
			to: email,
			subject,
			text
		})
	}

	subscribedTo(): DomainEventClass[] {
		return [TodoCreatedDomainEvent, TodoClaimedDomainEvent]
	}
}

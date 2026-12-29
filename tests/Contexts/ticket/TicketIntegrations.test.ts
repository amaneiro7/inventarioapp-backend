import { NotifyOnTicketEvents } from '../../../src/Contexts/Ticket/Ticket/application/NotifyOnTicketEvents'
import { TicketAssignedDomainEvent } from '../../../src/Contexts/Ticket/Ticket/domain/event/TicketEvents'
import { TicketResolver } from '../../../src/Contexts/Ticket/Ticket/application/TicketResolver'
import {
	TicketPriorityEnum,
	TicketSlaStatusEnum,
	TicketStatusEnum,
	TicketTypeEnum
} from '../../../src/Contexts/Ticket/domain/TicketEnums'
import {
	KnownErrorSeverityEnum,
	KnownErrorStatusEnum
} from '../../../src/Contexts/KnowledgeBase/KnownError/domain/entity/KnownError.dto'
import { type NotificationMailer } from '../../../src/Contexts/Shared/domain/NotificationMailer'
import { type UserRepository } from '../../../src/Contexts/User/user/domain/Repository/UserRepository'
import { type TicketRepository } from '../../../src/Contexts/Ticket/Ticket/domain/repository/TicketRepository'
import { type EmployeeRepository } from '../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type KnownErrorRepository } from '../../../src/Contexts/KnowledgeBase/KnownError/domain/repository/KnownErrorRepository'

describe('Ticket Notifications and KnowledgeBase Integration', () => {
	it('NotifyOnTicketEvents should send notification email to assigned user when ticket is assigned', async () => {
		const notificationMailer: jest.Mocked<NotificationMailer> = {
			send: jest.fn().mockResolvedValue({ sent: false, reason: 'MAIL_NOTIFICATIONS_DISABLED' })
		}
		const userRepository = {
			findById: jest.fn().mockResolvedValue({
				id: 'user-1',
				employee: { email: 'tecnico@corp.bnc.com' }
			})
		} as unknown as UserRepository

		const subscriber = new NotifyOnTicketEvents({ notificationMailer, userRepository })
		const event = new TicketAssignedDomainEvent({
			aggregateId: 'ticket-1',
			code: 'TCK-001',
			assignedToUserId: 'user-1',
			assignedUnidadId: 'unidad-1',
			resolvedByFirstContact: false
		})

		await subscriber.on(event)

		expect(userRepository.findById).toHaveBeenCalledWith('user-1')
		expect(notificationMailer.send).toHaveBeenCalledWith({
			to: 'tecnico@corp.bnc.com',
			subject: '[TCK-001] Ticket asignado',
			text: 'Se te ha asignado el ticket TCK-001.'
		})
	})

	it('TicketResolver.resolve should increment KnownError occurrenceCount when linking a new knownErrorId', async () => {
		const existingTicket = {
			id: '11111111-1111-4111-8111-111111111111',
			code: 'TK-2026-00001',
			parentTicketId: null,
			templateId: '22222222-2222-4222-8222-222222222222',
			areaId: '33333333-3333-4333-8333-333333333333',
			categoryId: '44444444-4444-4444-8444-444444444444',
			type: TicketTypeEnum.INCIDENT,
			priority: TicketPriorityEnum.HIGH,
			status: TicketStatusEnum.IN_PROGRESS,
			title: 'Error de red',
			description: 'Sin red',
			reporterUserId: '55555555-5555-4555-8555-555555555555',
			affectedEmployeeId: '66666666-6666-4666-8666-666666666666',
			assignedUnidadId: '77777777-7777-4777-8777-777777777777',
			assignedToUserId: '55555555-5555-4555-8555-555555555555',
			locationId: null,
			locationDetail: null,
			contactPhone: null,
			deviceId: null,
			softwareId: null,
			knownErrorId: null,
			customFields: {},
			firstResponseDueAt: null,
			firstRespondedAt: null,
			resolutionDueAt: null,
			resolvedAt: null,
			closedAt: null,
			slaPausedAt: null,
			slaPausedMinutes: 0,
			slaStatus: TicketSlaStatusEnum.ON_TRACK,
			resolutionSummary: null,
			cancellationReason: null,
			autoCloseAt: null,
			csatRating: null,
			csatComment: null,
			csatExpiresAt: null,
			resolvedByFirstContact: false,
			version: 1,
			createdAt: new Date(),
			updatedAt: new Date()
		}

		const knownErrorId = '88888888-8888-4888-8888-888888888888'
		const existingKnownError = {
			id: knownErrorId,
			code: 'KE-001',
			technicalCode: 'NET-01',
			title: 'Corte de enlace',
			symptoms: 'Sin ping',
			rootCause: 'Switch apagado',
			resolutionSteps: 'Encender switch',
			workaround: 'Usar enlace respaldo',
			severity: KnownErrorSeverityEnum.HIGH,
			status: KnownErrorStatusEnum.ACTIVE,
			occurrenceCount: 4,
			reportedByUserId: '55555555-5555-4555-8555-555555555555',
			verifiedByUserId: null,
			version: 2,
			createdAt: new Date(),
			updatedAt: new Date()
		}

		const ticketRepository = {
			findById: jest.fn().mockResolvedValue(existingTicket),
			save: jest.fn().mockImplementation(async payload => ({ ...existingTicket, ...payload, knownErrorId }))
		} as unknown as TicketRepository

		const employeeRepository = {
			findById: jest.fn().mockResolvedValue({ id: existingTicket.affectedEmployeeId, email: 'user@corp.bnc.com' })
		} as unknown as EmployeeRepository

		const knownErrorRepository = {
			findById: jest.fn().mockResolvedValue(existingKnownError),
			save: jest.fn().mockResolvedValue(existingKnownError)
		} as unknown as KnownErrorRepository

		const notificationMailer: jest.Mocked<NotificationMailer> = {
			send: jest.fn().mockResolvedValue({ sent: false, reason: 'MAIL_NOTIFICATIONS_DISABLED' })
		}

		const resolver = new TicketResolver({
			ticketRepository,
			employeeRepository,
			knownErrorRepository,
			notificationMailer
		})

		await resolver.resolve(
			{
				userId: '55555555-5555-4555-8555-555555555555',
				unidadId: '77777777-7777-4777-8777-777777777777',
				isAdmin: true,
				canResolve: true,
				canManageCatalog: false,
				canApprove: false,
				canRedirect: false,
				canAssign: false,
				canClaim: false,
				canViewConsole: true
			},
			existingTicket.id,
			{ resolutionSummary: 'Aplicado workaround', knownErrorId, version: 1 }
		)

		expect(knownErrorRepository.findById).toHaveBeenCalledWith(knownErrorId)
		expect(knownErrorRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: knownErrorId, occurrenceCount: 5 })
		)
	})
})

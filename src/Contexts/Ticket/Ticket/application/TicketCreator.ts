import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type { EventBus } from '../../../Shared/domain/event/EventBus'
import type { Logger } from '../../../Shared/domain/Logger'
import type { NotificationMailer } from '../../../Shared/domain/NotificationMailer'
import type { EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { EmployeeDoesNotExistError } from '../../../employee/Employee/domain/Errors/EmployeeDoesNotExistError'
import { TicketActivityTypeEnum, TicketApprovalStatusEnum, TicketApproverStrategyEnum } from '../../domain/TicketEnums'
import { TicketRoutingEngine } from '../../domain/TicketRoutingEngine'
import type { TicketTemplateDto } from '../../Catalog/domain/entity/TicketCatalog.dto'
import {
	TicketCategoryDoesNotExistError,
	TicketTemplateDoesNotExistError
} from '../../Catalog/domain/errors/TicketCatalogErrors'
import type { TicketCatalogRepository } from '../../Catalog/domain/repository/TicketCatalogRepository'
import { Ticket } from '../domain/entity/Ticket'
import { TicketSelfUnitCreationForbiddenError } from '../domain/errors/TicketErrors'
import type {
	CreateTicketInput,
	TicketActorContext,
	TicketApprovalDto,
	TicketDetailDto
} from '../domain/entity/Ticket.dto'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import { assertTemplateVisibleForActor, notifyBestEffort, publishEventsBestEffort } from './TicketScopeValidator'

export class TicketCreator {
	private readonly ticketRepository: TicketRepository
	private readonly ticketCatalogRepository: TicketCatalogRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly eventBus?: EventBus
	private readonly notificationMailer?: NotificationMailer
	private readonly logger?: Logger

	constructor({
		ticketRepository,
		ticketCatalogRepository,
		employeeRepository,
		eventBus,
		notificationMailer,
		logger
	}: {
		ticketRepository: TicketRepository
		ticketCatalogRepository: TicketCatalogRepository
		employeeRepository: EmployeeRepository
		eventBus?: EventBus
		notificationMailer?: NotificationMailer
		logger?: Logger
	}) {
		this.ticketRepository = ticketRepository
		this.ticketCatalogRepository = ticketCatalogRepository
		this.employeeRepository = employeeRepository
		this.eventBus = eventBus
		this.notificationMailer = notificationMailer
		this.logger = logger
	}

	async run(
		actor: TicketActorContext,
		input: CreateTicketInput,
		options?: { parentTicketId?: string | null; now?: Date }
	): Promise<TicketDetailDto> {
		const now = options?.now ?? new Date()
		const template = await this.ticketCatalogRepository.findTemplateById(input.templateId)
		if (!template || !template.isActive) {
			throw new TicketTemplateDoesNotExistError(input.templateId)
		}
		assertTemplateVisibleForActor(actor, template)

		const category = await this.ticketCatalogRepository.findCategoryById(template.categoryId)
		if (!category) {
			throw new TicketCategoryDoesNotExistError(template.categoryId)
		}

		const requestedAffectedId = input.affectedEmployeeId ?? actor.employeeId
		if (requestedAffectedId !== actor.employeeId && !actor.isAdmin && !actor.canCreateOnBehalf) {
			throw new ForbiddenError('No tienes permiso para crear tickets en nombre de otro empleado.')
		}

		const affectedEmployee = await this.employeeRepository.findById(requestedAffectedId)
		if (!affectedEmployee) {
			throw new EmployeeDoesNotExistError({ id: requestedAffectedId })
		}

		if (template.requiresDevice && !input.deviceId) {
			throw new InvalidArgumentError('Esta plantilla requiere indicar el equipo afectado.')
		}

		const resolvedLocationId = input.locationId ?? affectedEmployee.locationId ?? null
		if (template.requiresLocation && !resolvedLocationId) {
			throw new InvalidArgumentError('Esta plantilla requiere indicar la ubicación.')
		}

		const [rules, locationGeo] = await Promise.all([
			this.ticketCatalogRepository.listRoutingRules({
				areaId: category.areaId,
				categoryId: category.id,
				templateId: template.id,
				includeInactive: false
			}),
			resolvedLocationId
				? this.ticketCatalogRepository.findLocationGeoContext(resolvedLocationId)
				: Promise.resolve(null)
		])

		const routing = TicketRoutingEngine.resolveTargetUnidad({
			template,
			areaId: category.areaId,
			categoryId: category.id,
			categoryDefaultUnidadId: category.defaultUnidadId,
			locationGeo,
			rules
		})

		if (!actor.isAdmin && routing.targetUnidadId && actor.unidadId && routing.targetUnidadId === actor.unidadId) {
			if (!template.allowSelfUnitCreation) {
				throw new TicketSelfUnitCreationForbiddenError(
					'Este tipo de caso no permite registrar tickets dirigidos a tu propia unidad.'
				)
			}
			if (!actor.canCreateForOwnUnit) {
				throw new TicketSelfUnitCreationForbiddenError(
					'No tienes permiso (tickets:create-for-own-unit) para registrar tickets dirigidos a tu propia unidad.'
				)
			}
		}

		const code = await this.ticketRepository.nextCode(now.getUTCFullYear())
		const ticketEntity = Ticket.create({
			code,
			parentTicketId: options?.parentTicketId ?? null,
			templateId: template.id,
			areaId: category.areaId,
			categoryId: category.id,
			type: template.type,
			priority: input.priority ?? template.defaultPriority,
			title: input.title,
			description: input.description,
			reporterUserId: actor.userId,
			affectedEmployeeId: affectedEmployee.id,
			assignedUnidadId: routing.targetUnidadId,
			locationId: resolvedLocationId,
			locationDetail: input.locationDetail,
			contactPhone: input.contactPhone,
			deviceId: input.deviceId,
			softwareId: input.softwareId,
			knownErrorId: input.knownErrorId,
			customFields: input.customFields,
			requiresApproval: template.requiresApproval,
			firstResponseMinutes: template.firstResponseMinutes,
			resolutionMinutes: template.resolutionMinutes,
			now
		})

		const approval = template.requiresApproval
			? this.buildInitialApproval(template, affectedEmployee.unidadId ?? actor.unidadId)
			: null

		const detail = await this.ticketRepository.createWithInitialRecords({
			ticket: ticketEntity.toPrimitives(),
			approval,
			checklistTitles: template.defaultChecklist ?? [],
			activity: {
				actorUserId: actor.userId,
				activityType: TicketActivityTypeEnum.CREATED,
				description: `Ticket ${code} creado usando la plantilla "${template.name}".`,
				metadata: {
					templateId: template.id,
					matchedBy: routing.matchedBy,
					matchedRuleId: routing.matchedRuleId,
					targetUnidadId: routing.targetUnidadId,
					requiresApproval: template.requiresApproval
				}
			}
		})

		await publishEventsBestEffort(this.eventBus, ticketEntity.pullDomainEvents(), this.logger)
		await notifyBestEffort(
			this.notificationMailer,
			{
				to: affectedEmployee.email,
				subject: `[${detail.code}] Solicitud registrada: ${detail.title}`,
				text: `Tu ticket ${detail.code} ha sido registrado con estado ${detail.status}.`
			},
			this.logger
		)

		return detail
	}

	private buildInitialApproval(
		template: TicketTemplateDto,
		requesterUnidadId: string | null
	): Omit<TicketApprovalDto, 'id' | 'ticketId' | 'createdAt' | 'updatedAt'> {
		if (template.approverStrategy === TicketApproverStrategyEnum.SPECIFIC_USER) {
			return {
				approverUserId: template.approverUserId,
				approverUnidadId: null,
				status: TicketApprovalStatusEnum.PENDING,
				comment: null,
				decidedByUserId: null,
				decidedAt: null
			}
		}
		if (template.approverStrategy === TicketApproverStrategyEnum.SPECIFIC_UNIT) {
			return {
				approverUserId: null,
				approverUnidadId: template.approverUnidadId,
				status: TicketApprovalStatusEnum.PENDING,
				comment: null,
				decidedByUserId: null,
				decidedAt: null
			}
		}
		return {
			approverUserId: null,
			approverUnidadId: requesterUnidadId,
			status: TicketApprovalStatusEnum.PENDING,
			comment: null,
			decidedByUserId: null,
			decidedAt: null
		}
	}
}

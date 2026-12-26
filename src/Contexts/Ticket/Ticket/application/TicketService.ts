import { ApiError, InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type { Logger } from '../../../Shared/domain/Logger'
import type { NotificationMailer } from '../../../Shared/domain/NotificationMailer'
import httpStatus from '../../../Shared/infrastructure/utils/http-status'
import type { EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { UserTypeEnum } from '../../../User/user/domain/valueObject/UserType'
import {
	TicketActivityTypeEnum,
	TicketApprovalStatusEnum,
	TicketApproverStrategyEnum,
	TicketStatusEnum,
	TicketVisibilityScopeEnum
} from '../../domain/TicketEnums'
import { TicketRoutingEngine } from '../../domain/TicketRoutingEngine'
import type { TicketTemplateDto } from '../../Catalog/domain/TicketCatalog.dto'
import type { TicketCatalogRepository } from '../../Catalog/domain/TicketCatalogRepository'
import { Ticket } from '../domain/Ticket'
import type { TicketRepository } from '../domain/TicketRepository'
import type {
	CancelAndCloneTicketInput,
	CreateTicketInput,
	RedirectTicketInput,
	TicketActorContext,
	TicketApprovalDto,
	TicketAttachmentDto,
	TicketChecklistItemDto,
	TicketCommentDto,
	TicketDetailDto,
	TicketDto,
	TicketListResult,
	TicketListView,
	UpdateTicketInput
} from '../domain/Ticket.dto'
import type { LocalTicketAttachmentStorageService } from '../infrastructure/LocalTicketAttachmentStorageService'

export class TicketService {
	private readonly ticketRepository: TicketRepository
	private readonly ticketCatalogRepository: TicketCatalogRepository
	private readonly ticketAttachmentStorageService: LocalTicketAttachmentStorageService
	private readonly employeeRepository: EmployeeRepository
	private readonly notificationMailer?: NotificationMailer
	private readonly logger?: Logger

	constructor({
		ticketRepository,
		ticketCatalogRepository,
		ticketAttachmentStorageService,
		employeeRepository,
		notificationMailer,
		logger
	}: {
		ticketRepository: TicketRepository
		ticketCatalogRepository: TicketCatalogRepository
		ticketAttachmentStorageService: LocalTicketAttachmentStorageService
		employeeRepository: EmployeeRepository
		notificationMailer?: NotificationMailer
		logger?: Logger
	}) {
		this.ticketRepository = ticketRepository
		this.ticketCatalogRepository = ticketCatalogRepository
		this.ticketAttachmentStorageService = ticketAttachmentStorageService
		this.employeeRepository = employeeRepository
		this.notificationMailer = notificationMailer
		this.logger = logger
	}

	async list(
		actor: TicketActorContext,
		query: {
			view?: string
			status?: string
			areaId?: string
			categoryId?: string
			priority?: string
			slaStatus?: string
			assignedUnidadId?: string
			assignedToUserId?: string
			search?: string
			page?: number
			pageSize?: number
		}
	): Promise<TicketListResult> {
		const requestedView = (query.view ?? (actor.canReadList ? 'queue' : 'my')) as TicketListView
		const allowedViews = new Set<TicketListView>(['my', 'queue', 'assigned', 'approvals', 'all'])
		if (!allowedViews.has(requestedView)) {
			throw new InvalidArgumentError(`Vista de tickets inválida: "${query.view}".`)
		}

		if (
			(requestedView === 'queue' || requestedView === 'assigned' || requestedView === 'all') &&
			!actor.isAdmin &&
			!actor.canReadList
		) {
			throw new ForbiddenError('No tienes permiso para consultar colas o listados generales de tickets.')
		}
		if (requestedView === 'approvals' && !actor.isAdmin && !actor.canApprove && !actor.canReadList) {
			throw new ForbiddenError('No tienes permiso para consultar aprobaciones pendientes.')
		}

		return this.ticketRepository.list({
			view: requestedView,
			actorUserId: actor.userId,
			actorUnidadId: actor.unidadId,
			accessibleUnidadIds: actor.accessibleUnidadIds,
			isAdmin: actor.isAdmin,
			canManageCrossUnit: actor.canManageCrossUnit,
			status: query.status,
			areaId: query.areaId,
			categoryId: query.categoryId,
			priority: query.priority,
			slaStatus: query.slaStatus,
			assignedUnidadId: query.assignedUnidadId,
			assignedToUserId: query.assignedToUserId,
			search: query.search,
			page: query.page,
			pageSize: query.pageSize
		})
	}

	async getDetail(actor: TicketActorContext, ticketId: string): Promise<TicketDetailDto> {
		const includeInternal = actor.isAdmin || actor.canCommentInternal
		const detail = await this.ticketRepository.findDetailById(ticketId, {
			includeInternalComments: includeInternal
		})
		if (!detail) {
			throw new ApiError(httpStatus[404].statusCode, `El ticket <${ticketId}> no existe.`)
		}
		this.assertCanViewTicket(actor, detail, detail.approvals)
		return detail
	}

	async create(
		actor: TicketActorContext,
		input: CreateTicketInput,
		options?: { parentTicketId?: string | null; now?: Date }
	): Promise<TicketDetailDto> {
		const now = options?.now ?? new Date()
		const template = await this.ticketCatalogRepository.findTemplateById(input.templateId)
		if (!template || !template.isActive) {
			throw new ApiError(
				httpStatus[404].statusCode,
				`La plantilla de tickets <${input.templateId}> no existe o está inactiva.`
			)
		}
		this.assertTemplateVisibleForActor(actor, template)

		const category = await this.ticketCatalogRepository.findCategoryById(template.categoryId)
		if (!category) {
			throw new ApiError(
				httpStatus[404].statusCode,
				`La categoría <${template.categoryId}> de la plantilla no existe.`
			)
		}

		const requestedAffectedId = input.affectedEmployeeId ?? actor.employeeId
		if (requestedAffectedId !== actor.employeeId && !actor.isAdmin && !actor.canCreateOnBehalf) {
			throw new ForbiddenError('No tienes permiso para crear tickets en nombre de otro empleado.')
		}

		const affectedEmployee = await this.employeeRepository.findById(requestedAffectedId)
		if (!affectedEmployee) {
			throw new ApiError(httpStatus[404].statusCode, `El empleado <${requestedAffectedId}> no existe.`)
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
			locationGeo,
			rules
		})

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

		await this.notifyBestEffort({
			to: affectedEmployee.email,
			subject: `[${detail.code}] Solicitud registrada: ${detail.title}`,
			text: `Tu ticket ${detail.code} ha sido registrado con estado ${detail.status}.`
		})

		return detail
	}

	async update(actor: TicketActorContext, ticketId: string, input: UpdateTicketInput): Promise<TicketDto> {
		const existing = await this.requireTicket(ticketId)
		const isReporterOrAffected =
			existing.reporterUserId === actor.userId || existing.affectedEmployeeId === actor.employeeId
		if (!actor.isAdmin && !actor.canUpdate && !isReporterOrAffected) {
			throw new ForbiddenError('No tienes permiso para editar este ticket.')
		}
		if (!actor.isAdmin && !actor.canManageCrossUnit && !isReporterOrAffected) {
			this.assertTicketInUnidadScope(actor, existing)
		}

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input.version)
		const expectedVersion = existing.version

		entity.updateFields({
			title: input.title,
			description: input.description,
			priority: actor.isAdmin || actor.canUpdate ? input.priority : undefined,
			locationId: input.locationId,
			locationDetail: input.locationDetail,
			contactPhone: input.contactPhone,
			deviceId: input.deviceId,
			softwareId: input.softwareId,
			knownErrorId: input.knownErrorId,
			customFields: input.customFields
		})

		return this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.STATUS_CHANGED,
			description: 'Datos del ticket actualizados.',
			metadata: { updatedFields: Object.keys(input).filter(k => k !== 'version') }
		})
	}

	async claim(actor: TicketActorContext, ticketId: string, version?: number): Promise<TicketDto> {
		if (!actor.isAdmin && !actor.canClaim) {
			throw new ForbiddenError('No tienes permiso para tomar tickets.')
		}
		const existing = await this.requireTicket(ticketId)
		const template = await this.ticketCatalogRepository.findTemplateById(existing.templateId)
		const allowFcr = Boolean(template?.allowFirstContactResolution)
		const actorInAssignedUnit = this.isActorInUnidadScope(actor, existing.assignedUnidadId)

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(version)
		const expectedVersion = existing.version

		entity.claim({
			actorUserId: actor.userId,
			actorInAssignedUnit,
			allowFirstContactResolution: allowFcr,
			isAdmin: actor.isAdmin,
			canManageCrossUnit: actor.canManageCrossUnit
		})

		return this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.CLAIMED,
			description: 'Ticket tomado para atención.',
			metadata: { resolvedByFirstContact: entity.toPrimitives().resolvedByFirstContact }
		})
	}

	async assign(
		actor: TicketActorContext,
		ticketId: string,
		input: { assignedToUserId: string | null; assignedUnidadId?: string | null; version?: number }
	): Promise<TicketDto> {
		if (!actor.isAdmin && !actor.canAssign) {
			throw new ForbiddenError('No tienes permiso para asignar tickets.')
		}
		const existing = await this.requireTicket(ticketId)
		this.assertTicketInUnidadScope(actor, existing)

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input.version)
		const expectedVersion = existing.version

		entity.assign({
			assignedToUserId: input.assignedToUserId,
			assignedUnidadId: input.assignedUnidadId
		})

		return this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.ASSIGNED,
			description: input.assignedToUserId
				? `Ticket asignado al usuario ${input.assignedToUserId}.`
				: 'Ticket devuelto a la cola sin especialista asignado.',
			metadata: {
				previousAssignedToUserId: existing.assignedToUserId,
				assignedToUserId: input.assignedToUserId,
				assignedUnidadId: entity.assignedUnidadId
			}
		})
	}

	async pause(
		actor: TicketActorContext,
		ticketId: string,
		input?: { reason?: string; version?: number }
	): Promise<TicketDto> {
		if (!actor.isAdmin && !actor.canUpdate && !actor.canResolve) {
			throw new ForbiddenError('No tienes permiso para pausar este ticket.')
		}
		const existing = await this.requireTicket(ticketId)
		this.assertTicketInUnidadScope(actor, existing)

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input?.version)
		const expectedVersion = existing.version

		entity.pauseForUser()
		return this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.SLA_PAUSED,
			description: input?.reason?.trim()
				? `Ticket en espera del usuario (SLA pausado): ${input.reason.trim()}`
				: 'Ticket en espera del usuario (SLA pausado).',
			metadata: { reason: input?.reason?.trim() ?? null }
		})
	}

	async resume(actor: TicketActorContext, ticketId: string, input?: { version?: number }): Promise<TicketDto> {
		const existing = await this.requireTicket(ticketId)
		const isReporter = existing.reporterUserId === actor.userId
		if (!actor.isAdmin && !actor.canUpdate && !actor.canResolve && !isReporter) {
			throw new ForbiddenError('No tienes permiso para reanudar este ticket.')
		}
		if (!isReporter) {
			this.assertTicketInUnidadScope(actor, existing)
		}

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input?.version)
		const expectedVersion = existing.version

		const pausedDeltaMinutes = entity.resumeFromUser()
		return this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.SLA_RESUMED,
			description: `Ticket reanudado. SLA desplazado ${pausedDeltaMinutes} minutos hábiles.`,
			metadata: { pausedDeltaMinutes }
		})
	}

	async redirect(actor: TicketActorContext, ticketId: string, input: RedirectTicketInput): Promise<TicketDto> {
		if (!actor.isAdmin && !actor.canRedirect) {
			throw new ForbiddenError('No tienes permiso para redirigir tickets.')
		}
		const reason = input.reason?.trim()
		if (!reason) {
			throw new InvalidArgumentError('Debe indicar el motivo de redirección.')
		}

		const existing = await this.requireTicket(ticketId)
		this.assertTicketInUnidadScope(actor, existing)

		const newTemplate = await this.ticketCatalogRepository.findTemplateById(input.templateId)
		if (!newTemplate || !newTemplate.isActive) {
			throw new ApiError(
				httpStatus[404].statusCode,
				`La plantilla destino <${input.templateId}> no existe o está inactiva.`
			)
		}
		const newCategory = await this.ticketCatalogRepository.findCategoryById(newTemplate.categoryId)
		if (!newCategory) {
			throw new ApiError(httpStatus[404].statusCode, `La categoría <${newTemplate.categoryId}> no existe.`)
		}

		let targetUnidadId = input.assignedUnidadId ?? null
		if (!targetUnidadId) {
			const [rules, locationGeo] = await Promise.all([
				this.ticketCatalogRepository.listRoutingRules({
					areaId: newCategory.areaId,
					templateId: newTemplate.id,
					includeInactive: false
				}),
				existing.locationId
					? this.ticketCatalogRepository.findLocationGeoContext(existing.locationId)
					: Promise.resolve(null)
			])
			targetUnidadId = TicketRoutingEngine.resolveTargetUnidad({
				template: newTemplate,
				areaId: newCategory.areaId,
				locationGeo,
				rules
			}).targetUnidadId
		}

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input.version)
		const expectedVersion = existing.version

		entity.redirect({
			templateId: newTemplate.id,
			areaId: newCategory.areaId,
			categoryId: newCategory.id,
			type: newTemplate.type,
			priority: newTemplate.defaultPriority,
			assignedUnidadId: targetUnidadId,
			firstResponseMinutes: newTemplate.firstResponseMinutes,
			resolutionMinutes: newTemplate.resolutionMinutes
		})

		return this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.REDIRECTED,
			description: `Ticket redirigido a "${newTemplate.name}". Motivo: ${reason}`,
			metadata: {
				previousTemplateId: existing.templateId,
				previousUnidadId: existing.assignedUnidadId,
				newTemplateId: newTemplate.id,
				newUnidadId: targetUnidadId,
				reason
			}
		})
	}

	async cancelAndClone(
		actor: TicketActorContext,
		ticketId: string,
		input: CancelAndCloneTicketInput
	): Promise<{ cancelledTicket: TicketDto; clonedTicket: TicketDetailDto }> {
		if (!actor.isAdmin && !actor.canRedirect && !actor.canCancel) {
			throw new ForbiddenError('No tienes permiso para anular y clonar tickets.')
		}
		const reason = input.reason?.trim()
		if (!reason) {
			throw new InvalidArgumentError('Debe indicar el motivo para anular y clonar el ticket.')
		}

		const existing = await this.requireTicket(ticketId)
		this.assertTicketInUnidadScope(actor, existing)

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input.version)
		const expectedVersion = existing.version

		// Crear primero el ticket nuevo para validar plantilla/enrutamiento antes de cancelar el original
		const clonedTicket = await this.create(
			actor,
			{
				templateId: input.templateId,
				title: input.title ?? existing.title,
				description: input.description ?? existing.description,
				affectedEmployeeId: existing.affectedEmployeeId,
				locationId: input.locationId !== undefined ? input.locationId : existing.locationId,
				locationDetail: existing.locationDetail,
				contactPhone: existing.contactPhone,
				deviceId: existing.deviceId,
				softwareId: existing.softwareId,
				customFields: existing.customFields
			},
			{ parentTicketId: existing.id }
		)

		entity.cancel({ reason: `Anulado y clonado hacia ${clonedTicket.code}. Motivo: ${reason}` })
		const cancelledTicket = await this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.CANCELLED_AND_CLONED,
			description: `Ticket anulado y clonado como ${clonedTicket.code}. Motivo: ${reason}`,
			metadata: { clonedTicketId: clonedTicket.id, clonedTicketCode: clonedTicket.code, reason }
		})

		return { cancelledTicket, clonedTicket }
	}

	async resolve(
		actor: TicketActorContext,
		ticketId: string,
		input: { resolutionSummary: string; knownErrorId?: string | null; version?: number }
	): Promise<TicketDto> {
		if (!actor.isAdmin && !actor.canResolve) {
			throw new ForbiddenError('No tienes permiso para resolver tickets.')
		}
		const existing = await this.requireTicket(ticketId)
		this.assertTicketInUnidadScope(actor, existing)

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input.version)
		const expectedVersion = existing.version

		entity.resolve({
			resolutionSummary: input.resolutionSummary,
			knownErrorId: input.knownErrorId
		})

		const saved = await this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.STATUS_CHANGED,
			description: `Ticket resuelto: ${input.resolutionSummary.trim()}`,
			metadata: {
				previousStatus: existing.status,
				newStatus: TicketStatusEnum.RESOLVED,
				slaStatus: entity.toPrimitives().slaStatus
			}
		})

		const affected = await this.employeeRepository.findById(saved.affectedEmployeeId)
		await this.notifyBestEffort({
			to: affected?.email,
			subject: `[${saved.code}] Tu solicitud fue resuelta`,
			text: `El ticket ${saved.code} ha sido resuelto: ${saved.resolutionSummary ?? ''}`
		})

		return saved
	}

	async reopen(
		actor: TicketActorContext,
		ticketId: string,
		input?: { reason?: string; version?: number }
	): Promise<TicketDto> {
		const existing = await this.requireTicket(ticketId)
		const isOwner = existing.reporterUserId === actor.userId || existing.affectedEmployeeId === actor.employeeId
		if (!actor.isAdmin && !actor.canResolve && !actor.canUpdate && !isOwner) {
			throw new ForbiddenError('No tienes permiso para reabrir este ticket.')
		}
		if (!isOwner) {
			this.assertTicketInUnidadScope(actor, existing)
		}

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input?.version)
		const expectedVersion = existing.version

		entity.reopen()
		return this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.STATUS_CHANGED,
			description: input?.reason?.trim() ? `Ticket reabierto: ${input.reason.trim()}` : 'Ticket reabierto.',
			metadata: { previousStatus: existing.status, newStatus: entity.status }
		})
	}

	async close(actor: TicketActorContext, ticketId: string, input?: { version?: number }): Promise<TicketDto> {
		const existing = await this.requireTicket(ticketId)
		const isOwner = existing.reporterUserId === actor.userId || existing.affectedEmployeeId === actor.employeeId
		if (!actor.isAdmin && !actor.canClose && !isOwner) {
			throw new ForbiddenError('No tienes permiso para cerrar este ticket.')
		}
		if (!isOwner) {
			this.assertTicketInUnidadScope(actor, existing)
		}

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input?.version)
		const expectedVersion = existing.version

		entity.close()
		return this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.STATUS_CHANGED,
			description: 'Ticket cerrado.',
			metadata: { previousStatus: existing.status, newStatus: TicketStatusEnum.CLOSED }
		})
	}

	async cancel(
		actor: TicketActorContext,
		ticketId: string,
		input: { reason: string; version?: number }
	): Promise<TicketDto> {
		const existing = await this.requireTicket(ticketId)
		const isReporterAllowed =
			existing.reporterUserId === actor.userId &&
			(existing.status === TicketStatusEnum.PENDING_APPROVAL || existing.status === TicketStatusEnum.OPEN)
		if (!actor.isAdmin && !actor.canCancel && !isReporterAllowed) {
			throw new ForbiddenError('No tienes permiso para cancelar este ticket.')
		}
		if (!isReporterAllowed) {
			this.assertTicketInUnidadScope(actor, existing)
		}

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input.version)
		const expectedVersion = existing.version

		entity.cancel({ reason: input.reason })
		return this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.STATUS_CHANGED,
			description: `Ticket cancelado. Motivo: ${input.reason.trim()}`,
			metadata: { previousStatus: existing.status, newStatus: TicketStatusEnum.CANCELLED }
		})
	}

	async approve(
		actor: TicketActorContext,
		ticketId: string,
		input?: { comment?: string; version?: number }
	): Promise<TicketDto> {
		return this.decideApproval(actor, ticketId, TicketApprovalStatusEnum.APPROVED, input)
	}

	async reject(
		actor: TicketActorContext,
		ticketId: string,
		input?: { comment?: string; version?: number }
	): Promise<TicketDto> {
		return this.decideApproval(actor, ticketId, TicketApprovalStatusEnum.REJECTED, input)
	}

	async submitCsat(
		actor: TicketActorContext,
		ticketId: string,
		input: { rating: number; comment?: string | null }
	): Promise<TicketDto> {
		const existing = await this.requireTicket(ticketId)
		const isOwner = existing.reporterUserId === actor.userId || existing.affectedEmployeeId === actor.employeeId
		if (!isOwner && !actor.isAdmin) {
			throw new ForbiddenError('Solo el solicitante o el empleado afectado puede calificar este ticket.')
		}

		const entity = Ticket.fromPrimitives(existing)
		const expectedVersion = existing.version
		entity.submitCsat({ rating: input.rating, comment: input.comment })

		return this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.CSAT_SUBMITTED,
			description: `Calificación CSAT registrada: ${input.rating}/5.`,
			metadata: { rating: input.rating, comment: input.comment?.trim() ?? null }
		})
	}

	async addComment(
		actor: TicketActorContext,
		ticketId: string,
		input: { body: string; isInternal?: boolean }
	): Promise<TicketCommentDto> {
		const body = input.body?.trim()
		if (!body) {
			throw new InvalidArgumentError('El comentario no puede estar vacío.')
		}
		const isInternal = Boolean(input.isInternal)
		if (isInternal && !actor.isAdmin && !actor.canCommentInternal) {
			throw new ForbiddenError('No tienes permiso para agregar notas internas.')
		}

		const detail = await this.ticketRepository.findDetailById(ticketId, { includeInternalComments: false })
		if (!detail) {
			throw new ApiError(httpStatus[404].statusCode, `El ticket <${ticketId}> no existe.`)
		}
		this.assertCanViewTicket(actor, detail, detail.approvals)

		return this.ticketRepository.addComment(
			{
				ticketId,
				authorUserId: actor.userId,
				body,
				isInternal
			},
			isInternal
				? undefined
				: {
						actorUserId: actor.userId,
						activityType: TicketActivityTypeEnum.COMMENT_ADDED,
						description: 'Nuevo comentario agregado al ticket.',
						metadata: { isInternal }
					}
		)
	}

	async uploadAttachment(
		actor: TicketActorContext,
		ticketId: string,
		input: { buffer: Buffer; originalName: string; commentId?: string | null }
	): Promise<TicketAttachmentDto> {
		const detail = await this.ticketRepository.findDetailById(ticketId, { includeInternalComments: false })
		if (!detail) {
			throw new ApiError(httpStatus[404].statusCode, `El ticket <${ticketId}> no existe.`)
		}
		this.assertCanViewTicket(actor, detail, detail.approvals)

		const savedFile = await this.ticketAttachmentStorageService.saveAttachment({
			ticketId,
			buffer: input.buffer,
			originalName: input.originalName
		})

		try {
			return await this.ticketRepository.addAttachment(
				{
					ticketId,
					commentId: input.commentId ?? null,
					uploadedByUserId: actor.userId,
					originalName: savedFile.originalName,
					storedPath: savedFile.storedPath,
					mimeType: savedFile.mimeType,
					sizeBytes: savedFile.sizeBytes
				},
				{
					actorUserId: actor.userId,
					activityType: TicketActivityTypeEnum.ATTACHMENT_ADDED,
					description: `Archivo adjunto cargado: ${savedFile.originalName}`,
					metadata: { mimeType: savedFile.mimeType, sizeBytes: savedFile.sizeBytes }
				}
			)
		} catch (error) {
			await this.ticketAttachmentStorageService.deleteFile(savedFile.storedPath)
			throw error
		}
	}

	async downloadAttachment(
		actor: TicketActorContext,
		ticketId: string,
		attachmentId: string
	): Promise<{ attachment: TicketAttachmentDto; buffer: Buffer }> {
		const detail = await this.ticketRepository.findDetailById(ticketId, { includeInternalComments: false })
		if (!detail) {
			throw new ApiError(httpStatus[404].statusCode, `El ticket <${ticketId}> no existe.`)
		}
		this.assertCanViewTicket(actor, detail, detail.approvals)

		const attachment = await this.ticketRepository.findAttachmentById(ticketId, attachmentId)
		if (!attachment) {
			throw new ApiError(httpStatus[404].statusCode, `El adjunto <${attachmentId}> no existe en este ticket.`)
		}

		const buffer = await this.ticketAttachmentStorageService.readAttachment(attachment.storedPath)
		return { attachment, buffer }
	}

	async toggleChecklistItem(
		actor: TicketActorContext,
		ticketId: string,
		itemId: string,
		isCompleted: boolean
	): Promise<TicketChecklistItemDto> {
		if (!actor.isAdmin && !actor.canUpdate && !actor.canResolve) {
			throw new ForbiddenError('No tienes permiso para actualizar el checklist del ticket.')
		}
		const existing = await this.requireTicket(ticketId)
		this.assertTicketInUnidadScope(actor, existing)

		const updated = await this.ticketRepository.updateChecklistItem({
			ticketId,
			itemId,
			isCompleted,
			completedByUserId: actor.userId,
			completedAt: new Date()
		})
		if (!updated) {
			throw new ApiError(httpStatus[404].statusCode, `El ítem de checklist <${itemId}> no existe en este ticket.`)
		}
		return updated
	}

	private async decideApproval(
		actor: TicketActorContext,
		ticketId: string,
		decision: TicketApprovalStatusEnum.APPROVED | TicketApprovalStatusEnum.REJECTED,
		input?: { comment?: string; version?: number }
	): Promise<TicketDto> {
		if (!actor.isAdmin && !actor.canApprove) {
			throw new ForbiddenError('No tienes permiso para aprobar o rechazar tickets.')
		}
		const detail = await this.ticketRepository.findDetailById(ticketId, { includeInternalComments: false })
		if (!detail) {
			throw new ApiError(httpStatus[404].statusCode, `El ticket <${ticketId}> no existe.`)
		}

		const pending = detail.approvals.find(a => a.status === TicketApprovalStatusEnum.PENDING)
		if (!pending) {
			throw new ApiError(httpStatus[409].statusCode, 'El ticket no tiene una aprobación pendiente.')
		}
		const authorizedApprover =
			actor.isAdmin ||
			actor.canManageCrossUnit ||
			(pending.approverUserId !== null && pending.approverUserId === actor.userId) ||
			(pending.approverUnidadId !== null && this.isActorInUnidadScope(actor, pending.approverUnidadId))

		if (!authorizedApprover) {
			throw new ForbiddenError('No estás autorizado para decidir esta aprobación.')
		}

		const entity = Ticket.fromPrimitives(detail)
		entity.assertExpectedVersion(input?.version)
		const expectedVersion = detail.version
		const now = new Date()

		if (decision === TicketApprovalStatusEnum.APPROVED) {
			const template = await this.ticketCatalogRepository.findTemplateById(detail.templateId)
			entity.approve({
				firstResponseMinutes: template?.firstResponseMinutes ?? 60,
				resolutionMinutes: template?.resolutionMinutes ?? 480,
				now
			})
		} else {
			entity.reject({ reason: input?.comment, now })
		}

		return this.ticketRepository.save(
			entity.toPrimitives(),
			expectedVersion,
			{
				actorUserId: actor.userId,
				activityType:
					decision === TicketApprovalStatusEnum.APPROVED
						? TicketActivityTypeEnum.APPROVED
						: TicketActivityTypeEnum.REJECTED,
				description:
					decision === TicketApprovalStatusEnum.APPROVED
						? 'Ticket aprobado y enviado a la cola correspondiente.'
						: `Ticket rechazado. ${input?.comment?.trim() ?? ''}`.trim(),
				metadata: { approvalId: pending.id, comment: input?.comment?.trim() ?? null }
			},
			{
				approvalId: pending.id,
				status: decision,
				comment: input?.comment?.trim() ?? null,
				decidedByUserId: actor.userId,
				decidedAt: now
			}
		)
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

	private assertTemplateVisibleForActor(actor: TicketActorContext, template: TicketTemplateDto): void {
		if (actor.isAdmin) return
		if (template.visibilityScope === TicketVisibilityScopeEnum.ALL_USERS) return

		const isInternal = actor.userType === UserTypeEnum.STAFF || actor.userType === UserTypeEnum.SYSTEM
		if (template.visibilityScope === TicketVisibilityScopeEnum.INTERNAL_ONLY) {
			if (!isInternal) {
				throw new ForbiddenError('Esta plantilla solo está disponible para personal interno.')
			}
			return
		}

		if (template.visibilityScope === TicketVisibilityScopeEnum.RESTRICTED_UNITS) {
			if (!actor.unidadId || !template.allowedCreatorUnidadIds.includes(actor.unidadId)) {
				throw new ForbiddenError('Tu unidad no está autorizada para crear tickets con esta plantilla.')
			}
		}
	}

	private assertCanViewTicket(actor: TicketActorContext, ticket: TicketDto, approvals: TicketApprovalDto[]): void {
		if (actor.isAdmin || actor.canManageCrossUnit) return
		if (ticket.reporterUserId === actor.userId) return
		if (ticket.affectedEmployeeId === actor.employeeId) return
		if (ticket.assignedToUserId === actor.userId) return
		if (
			(actor.canReadList || actor.canRead) &&
			ticket.assignedUnidadId &&
			this.isActorInUnidadScope(actor, ticket.assignedUnidadId)
		) {
			return
		}
		if (
			actor.canApprove &&
			approvals.some(
				a =>
					a.status === TicketApprovalStatusEnum.PENDING &&
					((a.approverUserId !== null && a.approverUserId === actor.userId) ||
						(a.approverUnidadId !== null && this.isActorInUnidadScope(actor, a.approverUnidadId)))
			)
		) {
			return
		}
		throw new ForbiddenError('No tienes permiso para ver este ticket.')
	}

	private assertTicketInUnidadScope(actor: TicketActorContext, ticket: TicketDto): void {
		if (actor.isAdmin || actor.canManageCrossUnit) return
		if (ticket.assignedToUserId === actor.userId) return
		if (!this.isActorInUnidadScope(actor, ticket.assignedUnidadId)) {
			throw new ForbiddenError('No puedes operar sobre un ticket fuera de tu unidad jerárquica.')
		}
	}

	private isActorInUnidadScope(actor: TicketActorContext, unidadId: string | null): boolean {
		if (!unidadId) return false
		if (actor.accessibleUnidadIds.length > 0) {
			return actor.accessibleUnidadIds.includes(unidadId)
		}
		return actor.unidadId === unidadId
	}

	private async requireTicket(ticketId: string): Promise<TicketDto> {
		const ticket = await this.ticketRepository.findById(ticketId)
		if (!ticket) {
			throw new ApiError(httpStatus[404].statusCode, `El ticket <${ticketId}> no existe.`)
		}
		return ticket
	}

	private async notifyBestEffort({
		to,
		subject,
		text
	}: {
		to?: string | null
		subject: string
		text: string
	}): Promise<void> {
		if (!this.notificationMailer || !to) return
		try {
			await this.notificationMailer.send({ to, subject, text })
		} catch (error) {
			this.logger?.error(`[TicketService] Error enviando notificación a '${to}': ${String(error)}`)
		}
	}
}

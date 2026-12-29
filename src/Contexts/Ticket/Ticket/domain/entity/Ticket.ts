import { AggregateRoot } from '../../../../Shared/domain/AggregateRoot'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { OptimisticConcurrencyError } from '../../../../Shared/domain/errors/OptimisticConcurrencyError'
import { UserId } from '../../../../User/user/domain/valueObject/UserId'
import { EmployeeId } from '../../../../employee/Employee/domain/valueObject/EmployeeId'
import { UnidadId } from '../../../../employee/Unidad/domain/valueObject/UnidadId'
import { LocationId } from '../../../../Location/Location/domain/valueObject/LocationId'
import { DeviceId } from '../../../../Device/Device/domain/valueObject/DeviceId'
import { SoftwareId } from '../../../../Software/Software/domain/valueObject/SoftwareId'
import { KnownErrorId } from '../../../../KnowledgeBase/KnownError/domain/valueObject/KnownErrorId'
import {
	addBusinessDays,
	addBusinessMinutes,
	computeSlaStatus,
	diffBusinessMinutes
} from '../../../domain/BusinessHoursSlaCalculator'
import { TicketPriorityEnum, TicketSlaStatusEnum, TicketStatusEnum, TicketTypeEnum } from '../../../domain/TicketEnums'
import { TicketTemplateId } from '../../../Catalog/domain/valueObject/TicketTemplateId'
import { TicketAreaId } from '../../../Catalog/domain/valueObject/TicketAreaId'
import { TicketCategoryId } from '../../../Catalog/domain/valueObject/TicketCategoryId'
import { TicketId } from '../valueObject/TicketId'
import { TicketCode } from '../valueObject/TicketCode'
import { TicketTitle } from '../valueObject/TicketTitle'
import { TicketDescription } from '../valueObject/TicketDescription'
import { TicketType } from '../valueObject/TicketType'
import { TicketPriority } from '../valueObject/TicketPriority'
import { TicketStatus } from '../valueObject/TicketStatus'
import { TicketSlaStatus } from '../valueObject/TicketSlaStatus'
import { TicketCsatRating } from '../valueObject/TicketCsatRating'
import { TicketResolutionSummary } from '../valueObject/TicketResolutionSummary'
import { TicketCancellationReason } from '../valueObject/TicketCancellationReason'
import {
	TicketFirstContactResolutionForbiddenError,
	TicketInvalidStateTransitionError,
	TicketSelfClaimForbiddenError
} from '../errors/TicketErrors'
import {
	TicketAssignedDomainEvent,
	TicketCreatedDomainEvent,
	TicketCsatSubmittedDomainEvent,
	TicketRedirectedDomainEvent,
	TicketResolvedDomainEvent,
	TicketStatusChangedDomainEvent
} from '../event/TicketEvents'
import type { TicketDto } from './Ticket.dto'

const AUTO_CLOSE_BUSINESS_DAYS = 3
const CSAT_EXPIRATION_BUSINESS_DAYS = 5

export interface TicketCreateParams {
	id?: string
	code: string
	parentTicketId?: string | null
	templateId: string
	areaId: string
	categoryId: string
	type: TicketTypeEnum | string
	priority: TicketPriorityEnum | string
	title: string
	description: string
	reporterUserId: string
	affectedEmployeeId: string
	assignedUnidadId: string | null
	locationId?: string | null
	locationDetail?: string | null
	contactPhone?: string | null
	deviceId?: string | null
	softwareId?: string | null
	knownErrorId?: string | null
	customFields?: Record<string, unknown>
	requiresApproval: boolean
	firstResponseMinutes: number
	resolutionMinutes: number
	now?: Date
}

export interface TicketEditableFields {
	title?: string
	description?: string
	priority?: TicketPriorityEnum | string
	locationId?: string | null
	locationDetail?: string | null
	contactPhone?: string | null
	deviceId?: string | null
	softwareId?: string | null
	knownErrorId?: string | null
	customFields?: Record<string, unknown>
}

export class Ticket extends AggregateRoot {
	constructor(
		private readonly idVo: TicketId,
		private readonly codeVo: TicketCode,
		private readonly parentTicketId: TicketId | null,
		private templateId: TicketTemplateId,
		private areaId: TicketAreaId,
		private categoryId: TicketCategoryId,
		private type: TicketType,
		private priority: TicketPriority,
		private statusVo: TicketStatus,
		private title: TicketTitle,
		private description: TicketDescription,
		private readonly reporterUserIdVo: UserId,
		private readonly affectedEmployeeIdVo: EmployeeId,
		private assignedUnidadIdVo: UnidadId | null,
		private assignedToUserIdVo: UserId | null,
		private locationId: LocationId | null,
		private locationDetail: string | null,
		private contactPhone: string | null,
		private deviceId: DeviceId | null,
		private softwareId: SoftwareId | null,
		private knownErrorId: KnownErrorId | null,
		private customFields: Record<string, unknown>,
		private firstResponseDueAt: Date | null,
		private firstRespondedAt: Date | null,
		private resolutionDueAt: Date | null,
		private resolvedAt: Date | null,
		private closedAt: Date | null,
		private slaPausedAt: Date | null,
		private slaPausedMinutes: number,
		private slaStatus: TicketSlaStatus,
		private resolutionSummary: TicketResolutionSummary,
		private cancellationReason: TicketCancellationReason,
		private autoCloseAt: Date | null,
		private csatRating: TicketCsatRating | null,
		private csatComment: string | null,
		private csatExpiresAt: Date | null,
		private resolvedByFirstContact: boolean,
		private versionValue: number,
		private readonly createdAt: Date,
		private updatedAt: Date
	) {
		super()
	}

	static fromPrimitives(dto: TicketDto): Ticket {
		return new Ticket(
			new TicketId(dto.id),
			new TicketCode(dto.code),
			dto.parentTicketId ? new TicketId(dto.parentTicketId) : null,
			new TicketTemplateId(dto.templateId),
			new TicketAreaId(dto.areaId),
			new TicketCategoryId(dto.categoryId),
			new TicketType(dto.type),
			new TicketPriority(dto.priority),
			new TicketStatus(dto.status),
			new TicketTitle(dto.title),
			new TicketDescription(dto.description),
			new UserId(dto.reporterUserId),
			new EmployeeId(dto.affectedEmployeeId),
			dto.assignedUnidadId ? new UnidadId(dto.assignedUnidadId) : null,
			dto.assignedToUserId ? new UserId(dto.assignedToUserId) : null,
			dto.locationId ? new LocationId(dto.locationId) : null,
			dto.locationDetail ?? null,
			dto.contactPhone ?? null,
			dto.deviceId ? new DeviceId(dto.deviceId) : null,
			dto.softwareId ? new SoftwareId(dto.softwareId) : null,
			dto.knownErrorId ? new KnownErrorId(dto.knownErrorId) : null,
			dto.customFields ? { ...dto.customFields } : {},
			dto.firstResponseDueAt ? new Date(dto.firstResponseDueAt) : null,
			dto.firstRespondedAt ? new Date(dto.firstRespondedAt) : null,
			dto.resolutionDueAt ? new Date(dto.resolutionDueAt) : null,
			dto.resolvedAt ? new Date(dto.resolvedAt) : null,
			dto.closedAt ? new Date(dto.closedAt) : null,
			dto.slaPausedAt ? new Date(dto.slaPausedAt) : null,
			dto.slaPausedMinutes ?? 0,
			new TicketSlaStatus(dto.slaStatus),
			new TicketResolutionSummary(dto.resolutionSummary ?? null),
			new TicketCancellationReason(dto.cancellationReason ?? null),
			dto.autoCloseAt ? new Date(dto.autoCloseAt) : null,
			dto.csatRating !== null && dto.csatRating !== undefined ? new TicketCsatRating(dto.csatRating) : null,
			dto.csatComment ?? null,
			dto.csatExpiresAt ? new Date(dto.csatExpiresAt) : null,
			Boolean(dto.resolvedByFirstContact),
			dto.version ?? 0,
			new Date(dto.createdAt),
			new Date(dto.updatedAt)
		)
	}

	static create(params: TicketCreateParams): Ticket {
		const now = params.now ?? new Date()
		const id = params.id ? new TicketId(params.id) : TicketId.random()
		const code = new TicketCode(params.code)
		const templateId = new TicketTemplateId(params.templateId)
		const areaId = new TicketAreaId(params.areaId)
		const categoryId = new TicketCategoryId(params.categoryId)
		const type = new TicketType(params.type)
		const priority = new TicketPriority(params.priority)
		const status = new TicketStatus(
			params.requiresApproval ? TicketStatusEnum.PENDING_APPROVAL : TicketStatusEnum.OPEN
		)
		const title = new TicketTitle(params.title)
		const description = new TicketDescription(params.description)
		const reporterUserId = new UserId(params.reporterUserId)
		const affectedEmployeeId = new EmployeeId(params.affectedEmployeeId)
		const assignedUnidadId = params.assignedUnidadId ? new UnidadId(params.assignedUnidadId) : null

		const firstResponseDueAt = params.requiresApproval ? null : addBusinessMinutes(now, params.firstResponseMinutes)
		const resolutionDueAt = params.requiresApproval ? null : addBusinessMinutes(now, params.resolutionMinutes)

		const ticket = new Ticket(
			id,
			code,
			params.parentTicketId ? new TicketId(params.parentTicketId) : null,
			templateId,
			areaId,
			categoryId,
			type,
			priority,
			status,
			title,
			description,
			reporterUserId,
			affectedEmployeeId,
			assignedUnidadId,
			null,
			params.locationId ? new LocationId(params.locationId) : null,
			params.locationDetail?.trim() || null,
			params.contactPhone?.trim() || null,
			params.deviceId ? new DeviceId(params.deviceId) : null,
			params.softwareId ? new SoftwareId(params.softwareId) : null,
			params.knownErrorId ? new KnownErrorId(params.knownErrorId) : null,
			params.customFields ? { ...params.customFields } : {},
			firstResponseDueAt,
			null,
			resolutionDueAt,
			null,
			null,
			null,
			0,
			new TicketSlaStatus(TicketSlaStatusEnum.ON_TRACK),
			new TicketResolutionSummary(null),
			new TicketCancellationReason(null),
			null,
			null,
			null,
			null,
			false,
			0,
			now,
			now
		)

		ticket.record(
			new TicketCreatedDomainEvent({
				aggregateId: id.value,
				code: code.value,
				templateId: templateId.value,
				areaId: areaId.value,
				status: status.value,
				priority: priority.value,
				reporterUserId: reporterUserId.value,
				affectedEmployeeId: affectedEmployeeId.value,
				assignedUnidadId: assignedUnidadId?.value ?? null
			})
		)

		return ticket
	}

	toPrimitives(): TicketDto {
		return {
			id: this.idVo.value,
			code: this.codeVo.value,
			parentTicketId: this.parentTicketId?.value ?? null,
			templateId: this.templateId.value,
			areaId: this.areaId.value,
			categoryId: this.categoryId.value,
			type: this.type.value,
			priority: this.priority.value,
			status: this.statusVo.value,
			title: this.title.value,
			description: this.description.value,
			reporterUserId: this.reporterUserIdVo.value,
			affectedEmployeeId: this.affectedEmployeeIdVo.value,
			assignedUnidadId: this.assignedUnidadIdVo?.value ?? null,
			assignedToUserId: this.assignedToUserIdVo?.value ?? null,
			locationId: this.locationId?.value ?? null,
			locationDetail: this.locationDetail,
			contactPhone: this.contactPhone,
			deviceId: this.deviceId?.value ?? null,
			softwareId: this.softwareId?.value ?? null,
			knownErrorId: this.knownErrorId?.value ?? null,
			customFields: { ...this.customFields },
			firstResponseDueAt: this.firstResponseDueAt,
			firstRespondedAt: this.firstRespondedAt,
			resolutionDueAt: this.resolutionDueAt,
			resolvedAt: this.resolvedAt,
			closedAt: this.closedAt,
			slaPausedAt: this.slaPausedAt,
			slaPausedMinutes: this.slaPausedMinutes,
			slaStatus: this.slaStatus.value,
			resolutionSummary: this.resolutionSummary.value,
			cancellationReason: this.cancellationReason.value,
			autoCloseAt: this.autoCloseAt,
			csatRating: this.csatRating?.value ?? null,
			csatComment: this.csatComment,
			csatExpiresAt: this.csatExpiresAt,
			resolvedByFirstContact: this.resolvedByFirstContact,
			version: this.versionValue,
			createdAt: this.createdAt,
			updatedAt: this.updatedAt
		}
	}

	get id(): string {
		return this.idVo.value
	}

	get code(): string {
		return this.codeVo.value
	}

	get status(): TicketStatusEnum {
		return this.statusVo.value
	}

	get version(): number {
		return this.versionValue
	}

	get assignedUnidadId(): string | null {
		return this.assignedUnidadIdVo?.value ?? null
	}

	get assignedToUserId(): string | null {
		return this.assignedToUserIdVo?.value ?? null
	}

	get reporterUserId(): string {
		return this.reporterUserIdVo.value
	}

	get affectedEmployeeId(): string {
		return this.affectedEmployeeIdVo.value
	}

	assertExpectedVersion(expectedVersion?: number): void {
		if (expectedVersion !== undefined && Number(expectedVersion) !== this.versionValue) {
			throw new OptimisticConcurrencyError()
		}
	}

	private bump(now: Date): void {
		this.versionValue += 1
		this.updatedAt = now
	}

	updateFields(fields: TicketEditableFields, now: Date = new Date()): void {
		if (this.statusVo.value === TicketStatusEnum.CLOSED || this.statusVo.value === TicketStatusEnum.CANCELLED) {
			throw new TicketInvalidStateTransitionError('No se puede editar un ticket cerrado o cancelado.')
		}
		if (fields.title !== undefined) {
			this.title = new TicketTitle(fields.title)
		}
		if (fields.description !== undefined) {
			this.description = new TicketDescription(fields.description)
		}
		if (fields.priority !== undefined) {
			this.priority = new TicketPriority(fields.priority)
		}
		if (fields.locationId !== undefined) {
			this.locationId = fields.locationId ? new LocationId(fields.locationId) : null
		}
		if (fields.locationDetail !== undefined) {
			this.locationDetail = fields.locationDetail?.trim() || null
		}
		if (fields.contactPhone !== undefined) {
			this.contactPhone = fields.contactPhone?.trim() || null
		}
		if (fields.deviceId !== undefined) {
			this.deviceId = fields.deviceId ? new DeviceId(fields.deviceId) : null
		}
		if (fields.softwareId !== undefined) {
			this.softwareId = fields.softwareId ? new SoftwareId(fields.softwareId) : null
		}
		if (fields.knownErrorId !== undefined) {
			this.knownErrorId = fields.knownErrorId ? new KnownErrorId(fields.knownErrorId) : null
		}
		if (fields.customFields !== undefined) {
			this.customFields = { ...fields.customFields }
		}
		this.bump(now)
	}

	approve({
		firstResponseMinutes,
		resolutionMinutes,
		now = new Date()
	}: {
		firstResponseMinutes: number
		resolutionMinutes: number
		now?: Date
	}): void {
		if (this.statusVo.value !== TicketStatusEnum.PENDING_APPROVAL) {
			throw new TicketInvalidStateTransitionError(
				'Solo se pueden aprobar tickets que estén pendientes de aprobación.'
			)
		}
		const prev = this.statusVo.value
		this.statusVo = new TicketStatus(TicketStatusEnum.OPEN)
		this.firstResponseDueAt = addBusinessMinutes(now, firstResponseMinutes)
		this.resolutionDueAt = addBusinessMinutes(now, resolutionMinutes)
		this.slaStatus = new TicketSlaStatus(TicketSlaStatusEnum.ON_TRACK)
		this.bump(now)
		this.record(
			new TicketStatusChangedDomainEvent({
				aggregateId: this.idVo.value,
				code: this.codeVo.value,
				previousStatus: prev,
				newStatus: this.statusVo.value
			})
		)
	}

	reject({ reason, now = new Date() }: { reason?: string; now?: Date }): void {
		if (this.statusVo.value !== TicketStatusEnum.PENDING_APPROVAL) {
			throw new TicketInvalidStateTransitionError(
				'Solo se pueden rechazar tickets que estén pendientes de aprobación.'
			)
		}
		const prev = this.statusVo.value
		this.statusVo = new TicketStatus(TicketStatusEnum.CANCELLED)
		this.cancellationReason = new TicketCancellationReason(
			reason?.trim() || 'Solicitud rechazada por el aprobador.'
		)
		this.firstResponseDueAt = null
		this.resolutionDueAt = null
		this.slaPausedAt = null
		this.bump(now)
		this.record(
			new TicketStatusChangedDomainEvent({
				aggregateId: this.idVo.value,
				code: this.codeVo.value,
				previousStatus: prev,
				newStatus: this.statusVo.value
			})
		)
	}

	claim({
		actorUserId,
		actorInAssignedUnit,
		allowFirstContactResolution,
		allowSelfClaim = true,
		isAdmin,
		canManageCrossUnit,
		canAssign = false,
		now = new Date()
	}: {
		actorUserId: string
		actorInAssignedUnit: boolean
		allowFirstContactResolution: boolean
		allowSelfClaim?: boolean
		isAdmin: boolean
		canManageCrossUnit: boolean
		canAssign?: boolean
		now?: Date
	}): void {
		const nonClaimableStatuses = new Set<TicketStatusEnum>([
			TicketStatusEnum.PENDING_APPROVAL,
			TicketStatusEnum.RESOLVED,
			TicketStatusEnum.CLOSED,
			TicketStatusEnum.CANCELLED
		])
		if (nonClaimableStatuses.has(this.statusVo.value)) {
			throw new TicketInvalidStateTransitionError(
				`No se puede tomar un ticket en estado "${this.statusVo.value}".`
			)
		}
		const actorIdVo = new UserId(actorUserId)
		if (this.assignedToUserIdVo && this.assignedToUserIdVo.value !== actorIdVo.value) {
			throw new TicketInvalidStateTransitionError('El ticket ya está asignado a otro especialista.')
		}
		if (!actorInAssignedUnit && !isAdmin && !canManageCrossUnit && !allowFirstContactResolution) {
			throw new TicketFirstContactResolutionForbiddenError()
		}
		if (!allowSelfClaim && !isAdmin && !canAssign) {
			throw new TicketSelfClaimForbiddenError()
		}

		this.assignedToUserIdVo = actorIdVo
		this.firstRespondedAt = this.firstRespondedAt ?? now
		if (!actorInAssignedUnit && allowFirstContactResolution) {
			this.resolvedByFirstContact = true
		}
		if (this.statusVo.value === TicketStatusEnum.OPEN) {
			this.statusVo = new TicketStatus(TicketStatusEnum.IN_PROGRESS)
		}
		this.bump(now)
		this.record(
			new TicketAssignedDomainEvent({
				aggregateId: this.idVo.value,
				code: this.codeVo.value,
				assignedToUserId: this.assignedToUserIdVo.value,
				assignedUnidadId: this.assignedUnidadIdVo?.value ?? null,
				resolvedByFirstContact: this.resolvedByFirstContact
			})
		)
	}

	assign({
		assignedToUserId,
		assignedUnidadId,
		now = new Date()
	}: {
		assignedToUserId: string | null
		assignedUnidadId?: string | null
		now?: Date
	}): void {
		if (
			this.statusVo.value === TicketStatusEnum.CLOSED ||
			this.statusVo.value === TicketStatusEnum.CANCELLED ||
			this.statusVo.value === TicketStatusEnum.RESOLVED
		) {
			throw new TicketInvalidStateTransitionError(
				`No se puede reasignar un ticket en estado "${this.statusVo.value}".`
			)
		}

		if (assignedUnidadId !== undefined) {
			this.assignedUnidadIdVo = assignedUnidadId ? new UnidadId(assignedUnidadId) : null
		}
		this.assignedToUserIdVo = assignedToUserId ? new UserId(assignedToUserId) : null

		if (this.assignedToUserIdVo && this.statusVo.value === TicketStatusEnum.OPEN) {
			this.statusVo = new TicketStatus(TicketStatusEnum.IN_PROGRESS)
			this.firstRespondedAt = this.firstRespondedAt ?? now
		} else if (!this.assignedToUserIdVo && this.statusVo.value === TicketStatusEnum.IN_PROGRESS) {
			this.statusVo = new TicketStatus(TicketStatusEnum.OPEN)
		}
		this.bump(now)
		this.record(
			new TicketAssignedDomainEvent({
				aggregateId: this.idVo.value,
				code: this.codeVo.value,
				assignedToUserId: this.assignedToUserIdVo?.value ?? null,
				assignedUnidadId: this.assignedUnidadIdVo?.value ?? null,
				resolvedByFirstContact: this.resolvedByFirstContact
			})
		)
	}

	pauseForUser({ now = new Date() }: { now?: Date } = {}): void {
		if (this.statusVo.value !== TicketStatusEnum.OPEN && this.statusVo.value !== TicketStatusEnum.IN_PROGRESS) {
			throw new TicketInvalidStateTransitionError(
				'Solo se puede pausar en espera del usuario un ticket abierto o en progreso.'
			)
		}
		const prev = this.statusVo.value
		this.statusVo = new TicketStatus(TicketStatusEnum.WAITING_USER)
		this.slaPausedAt = now
		this.slaStatus = new TicketSlaStatus(TicketSlaStatusEnum.PAUSED)
		this.bump(now)
		this.record(
			new TicketStatusChangedDomainEvent({
				aggregateId: this.idVo.value,
				code: this.codeVo.value,
				previousStatus: prev,
				newStatus: this.statusVo.value
			})
		)
	}

	resumeFromUser({ now = new Date() }: { now?: Date } = {}): number {
		if (this.statusVo.value !== TicketStatusEnum.WAITING_USER) {
			throw new TicketInvalidStateTransitionError(
				'Solo se puede reanudar un ticket que esté en espera del usuario.'
			)
		}
		const prev = this.statusVo.value
		const pausedDeltaMinutes = this.applyPauseShift(now)
		this.statusVo = new TicketStatus(this.assignedToUserIdVo ? TicketStatusEnum.IN_PROGRESS : TicketStatusEnum.OPEN)
		this.slaStatus = new TicketSlaStatus(
			computeSlaStatus({
				now,
				createdAt: this.createdAt,
				resolutionDueAt: this.resolutionDueAt,
				pausedAt: null,
				resolvedAt: null
			})
		)
		this.bump(now)
		this.record(
			new TicketStatusChangedDomainEvent({
				aggregateId: this.idVo.value,
				code: this.codeVo.value,
				previousStatus: prev,
				newStatus: this.statusVo.value
			})
		)
		return pausedDeltaMinutes
	}

	redirect({
		templateId,
		areaId,
		categoryId,
		type,
		priority,
		assignedUnidadId,
		firstResponseMinutes,
		resolutionMinutes,
		now = new Date()
	}: {
		templateId: string
		areaId: string
		categoryId: string
		type: TicketTypeEnum | string
		priority: TicketPriorityEnum | string
		assignedUnidadId: string | null
		firstResponseMinutes?: number
		resolutionMinutes?: number
		now?: Date
	}): void {
		if (
			this.statusVo.value === TicketStatusEnum.RESOLVED ||
			this.statusVo.value === TicketStatusEnum.CLOSED ||
			this.statusVo.value === TicketStatusEnum.CANCELLED
		) {
			throw new TicketInvalidStateTransitionError(
				`No se puede redirigir un ticket en estado "${this.statusVo.value}".`
			)
		}

		const previousTemplateId = this.templateId.value
		const previousUnidadId = this.assignedUnidadIdVo?.value ?? null

		this.templateId = new TicketTemplateId(templateId)
		this.areaId = new TicketAreaId(areaId)
		this.categoryId = new TicketCategoryId(categoryId)
		this.type = new TicketType(type)
		this.priority = new TicketPriority(priority)
		this.assignedUnidadIdVo = assignedUnidadId ? new UnidadId(assignedUnidadId) : null
		this.assignedToUserIdVo = null

		if (this.statusVo.value !== TicketStatusEnum.PENDING_APPROVAL) {
			this.statusVo = new TicketStatus(TicketStatusEnum.OPEN)
			this.slaPausedAt = null
			if (firstResponseMinutes !== undefined) {
				this.firstResponseDueAt = addBusinessMinutes(now, firstResponseMinutes)
			}
			if (resolutionMinutes !== undefined) {
				this.resolutionDueAt = addBusinessMinutes(now, resolutionMinutes)
			}
			this.slaStatus = new TicketSlaStatus(
				computeSlaStatus({
					now,
					createdAt: this.createdAt,
					resolutionDueAt: this.resolutionDueAt,
					pausedAt: null,
					resolvedAt: null
				})
			)
		}

		this.bump(now)
		this.record(
			new TicketRedirectedDomainEvent({
				aggregateId: this.idVo.value,
				code: this.codeVo.value,
				previousTemplateId,
				newTemplateId: this.templateId.value,
				previousUnidadId,
				newUnidadId: this.assignedUnidadIdVo?.value ?? null
			})
		)
	}

	resolve({
		resolutionSummary,
		knownErrorId,
		now = new Date()
	}: {
		resolutionSummary: string
		knownErrorId?: string | null
		now?: Date
	}): void {
		if (
			this.statusVo.value !== TicketStatusEnum.OPEN &&
			this.statusVo.value !== TicketStatusEnum.IN_PROGRESS &&
			this.statusVo.value !== TicketStatusEnum.WAITING_USER
		) {
			throw new TicketInvalidStateTransitionError(
				`No se puede resolver un ticket en estado "${this.statusVo.value}".`
			)
		}
		const summaryVo = new TicketResolutionSummary(resolutionSummary)
		if (!summaryVo.value) {
			throw new InvalidArgumentError('Debe indicar un resumen de la resolución.')
		}
		if (this.statusVo.value === TicketStatusEnum.WAITING_USER) {
			this.applyPauseShift(now)
		}
		if (knownErrorId !== undefined) {
			this.knownErrorId = knownErrorId ? new KnownErrorId(knownErrorId) : null
		}
		this.resolutionSummary = summaryVo
		this.statusVo = new TicketStatus(TicketStatusEnum.RESOLVED)
		this.firstRespondedAt = this.firstRespondedAt ?? now
		this.resolvedAt = now
		this.autoCloseAt = addBusinessDays(now, AUTO_CLOSE_BUSINESS_DAYS)
		this.csatExpiresAt = addBusinessDays(now, CSAT_EXPIRATION_BUSINESS_DAYS)
		this.slaStatus = new TicketSlaStatus(
			computeSlaStatus({
				now,
				createdAt: this.createdAt,
				resolutionDueAt: this.resolutionDueAt,
				pausedAt: null,
				resolvedAt: now
			})
		)
		this.bump(now)
		this.record(
			new TicketResolvedDomainEvent({
				aggregateId: this.idVo.value,
				code: this.codeVo.value,
				slaStatus: this.slaStatus.value,
				resolvedByFirstContact: this.resolvedByFirstContact
			})
		)
	}

	reopen({ now = new Date() }: { now?: Date } = {}): void {
		if (this.statusVo.value !== TicketStatusEnum.RESOLVED) {
			throw new TicketInvalidStateTransitionError('Solo se pueden reabrir tickets en estado resuelto.')
		}
		const prev = this.statusVo.value
		this.statusVo = new TicketStatus(this.assignedToUserIdVo ? TicketStatusEnum.IN_PROGRESS : TicketStatusEnum.OPEN)
		this.resolvedAt = null
		this.autoCloseAt = null
		this.csatExpiresAt = null
		this.resolutionSummary = new TicketResolutionSummary(null)
		this.slaStatus = new TicketSlaStatus(
			computeSlaStatus({
				now,
				createdAt: this.createdAt,
				resolutionDueAt: this.resolutionDueAt,
				pausedAt: null,
				resolvedAt: null
			})
		)
		this.bump(now)
		this.record(
			new TicketStatusChangedDomainEvent({
				aggregateId: this.idVo.value,
				code: this.codeVo.value,
				previousStatus: prev,
				newStatus: this.statusVo.value
			})
		)
	}

	close({ now = new Date() }: { now?: Date } = {}): void {
		if (this.statusVo.value !== TicketStatusEnum.RESOLVED) {
			throw new TicketInvalidStateTransitionError('Solo se pueden cerrar tickets que estén resueltos.')
		}
		const prev = this.statusVo.value
		this.statusVo = new TicketStatus(TicketStatusEnum.CLOSED)
		this.closedAt = now
		this.autoCloseAt = null
		this.bump(now)
		this.record(
			new TicketStatusChangedDomainEvent({
				aggregateId: this.idVo.value,
				code: this.codeVo.value,
				previousStatus: prev,
				newStatus: this.statusVo.value
			})
		)
	}

	cancel({ reason, now = new Date() }: { reason: string; now?: Date }): void {
		if (this.statusVo.value === TicketStatusEnum.CLOSED || this.statusVo.value === TicketStatusEnum.CANCELLED) {
			throw new TicketInvalidStateTransitionError('El ticket ya se encuentra cerrado o cancelado.')
		}
		const reasonVo = new TicketCancellationReason(reason)
		if (!reasonVo.value) {
			throw new InvalidArgumentError('Debe indicar el motivo de cancelación del ticket.')
		}
		const prev = this.statusVo.value
		this.statusVo = new TicketStatus(TicketStatusEnum.CANCELLED)
		this.cancellationReason = reasonVo
		this.slaPausedAt = null
		this.autoCloseAt = null
		this.bump(now)
		this.record(
			new TicketStatusChangedDomainEvent({
				aggregateId: this.idVo.value,
				code: this.codeVo.value,
				previousStatus: prev,
				newStatus: this.statusVo.value
			})
		)
	}

	submitCsat({ rating, comment, now = new Date() }: { rating: number; comment?: string | null; now?: Date }): void {
		if (this.statusVo.value !== TicketStatusEnum.RESOLVED && this.statusVo.value !== TicketStatusEnum.CLOSED) {
			throw new TicketInvalidStateTransitionError('Solo se puede calificar un ticket resuelto o cerrado.')
		}
		if (this.csatRating !== null) {
			throw new TicketInvalidStateTransitionError('Este ticket ya fue calificado anteriormente.')
		}
		if (this.csatExpiresAt && now.getTime() > this.csatExpiresAt.getTime()) {
			throw new TicketInvalidStateTransitionError('El plazo para calificar este ticket ha expirado.')
		}
		const ratingVo = new TicketCsatRating(rating)
		this.csatRating = ratingVo
		this.csatComment = comment?.trim() || null
		this.bump(now)
		this.record(
			new TicketCsatSubmittedDomainEvent({
				aggregateId: this.idVo.value,
				code: this.codeVo.value,
				rating: ratingVo.value
			})
		)
	}

	private applyPauseShift(now: Date): number {
		if (!this.slaPausedAt) {
			return 0
		}
		const pausedDeltaMinutes = diffBusinessMinutes(this.slaPausedAt, now)
		if (pausedDeltaMinutes > 0) {
			if (this.firstResponseDueAt && !this.firstRespondedAt) {
				this.firstResponseDueAt = addBusinessMinutes(this.firstResponseDueAt, pausedDeltaMinutes)
			}
			if (this.resolutionDueAt) {
				this.resolutionDueAt = addBusinessMinutes(this.resolutionDueAt, pausedDeltaMinutes)
			}
			this.slaPausedMinutes += pausedDeltaMinutes
		}
		this.slaPausedAt = null
		return pausedDeltaMinutes
	}
}

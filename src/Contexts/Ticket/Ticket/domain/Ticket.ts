import { randomUUID } from 'node:crypto'
import { ApiError, InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import { OptimisticConcurrencyError } from '../../../Shared/domain/errors/OptimisticConcurrencyError'
import httpStatus from '../../../Shared/infrastructure/utils/http-status'
import {
	addBusinessDays,
	addBusinessMinutes,
	computeSlaStatus,
	diffBusinessMinutes
} from '../../domain/BusinessHoursSlaCalculator'
import { TicketPriorityEnum, TicketSlaStatusEnum, TicketStatusEnum, TicketTypeEnum } from '../../domain/TicketEnums'
import type { TicketDto } from './Ticket.dto'

const AUTO_CLOSE_BUSINESS_DAYS = 3
const CSAT_EXPIRATION_BUSINESS_DAYS = 5

const VALID_PRIORITIES = new Set<string>(Object.values(TicketPriorityEnum))
const VALID_TYPES = new Set<string>(Object.values(TicketTypeEnum))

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

export class Ticket {
	private constructor(private readonly props: TicketDto) {}

	static fromPrimitives(dto: TicketDto): Ticket {
		return new Ticket({
			...dto,
			customFields: dto.customFields ? { ...dto.customFields } : {},
			firstResponseDueAt: dto.firstResponseDueAt ? new Date(dto.firstResponseDueAt) : null,
			firstRespondedAt: dto.firstRespondedAt ? new Date(dto.firstRespondedAt) : null,
			resolutionDueAt: dto.resolutionDueAt ? new Date(dto.resolutionDueAt) : null,
			resolvedAt: dto.resolvedAt ? new Date(dto.resolvedAt) : null,
			closedAt: dto.closedAt ? new Date(dto.closedAt) : null,
			slaPausedAt: dto.slaPausedAt ? new Date(dto.slaPausedAt) : null,
			autoCloseAt: dto.autoCloseAt ? new Date(dto.autoCloseAt) : null,
			csatExpiresAt: dto.csatExpiresAt ? new Date(dto.csatExpiresAt) : null,
			createdAt: new Date(dto.createdAt),
			updatedAt: new Date(dto.updatedAt)
		})
	}

	static create(params: TicketCreateParams): Ticket {
		const now = params.now ?? new Date()
		const title = Ticket.validateTitle(params.title)
		const description = Ticket.validateDescription(params.description)
		const type = Ticket.validateType(params.type)
		const priority = Ticket.validatePriority(params.priority)

		const status = params.requiresApproval ? TicketStatusEnum.PENDING_APPROVAL : TicketStatusEnum.OPEN
		const firstResponseDueAt = params.requiresApproval ? null : addBusinessMinutes(now, params.firstResponseMinutes)
		const resolutionDueAt = params.requiresApproval ? null : addBusinessMinutes(now, params.resolutionMinutes)

		return new Ticket({
			id: params.id ?? randomUUID(),
			code: params.code,
			parentTicketId: params.parentTicketId ?? null,
			templateId: params.templateId,
			areaId: params.areaId,
			categoryId: params.categoryId,
			type,
			priority,
			status,
			title,
			description,
			reporterUserId: params.reporterUserId,
			affectedEmployeeId: params.affectedEmployeeId,
			assignedUnidadId: params.assignedUnidadId,
			assignedToUserId: null,
			locationId: params.locationId ?? null,
			locationDetail: params.locationDetail?.trim() || null,
			contactPhone: params.contactPhone?.trim() || null,
			deviceId: params.deviceId ?? null,
			softwareId: params.softwareId ?? null,
			knownErrorId: params.knownErrorId ?? null,
			customFields: params.customFields ? { ...params.customFields } : {},
			firstResponseDueAt,
			firstRespondedAt: null,
			resolutionDueAt,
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
			version: 0,
			createdAt: now,
			updatedAt: now
		})
	}

	toPrimitives(): TicketDto {
		return {
			...this.props,
			customFields: { ...this.props.customFields }
		}
	}

	get id(): string {
		return this.props.id
	}

	get code(): string {
		return this.props.code
	}

	get status(): TicketStatusEnum {
		return this.props.status
	}

	get version(): number {
		return this.props.version
	}

	get assignedUnidadId(): string | null {
		return this.props.assignedUnidadId
	}

	get assignedToUserId(): string | null {
		return this.props.assignedToUserId
	}

	get reporterUserId(): string {
		return this.props.reporterUserId
	}

	get affectedEmployeeId(): string {
		return this.props.affectedEmployeeId
	}

	assertExpectedVersion(expectedVersion?: number): void {
		if (expectedVersion !== undefined && Number(expectedVersion) !== this.props.version) {
			throw new OptimisticConcurrencyError()
		}
	}

	private bump(now: Date): void {
		this.props.version += 1
		this.props.updatedAt = now
	}

	updateFields(fields: TicketEditableFields, now: Date = new Date()): void {
		if (this.props.status === TicketStatusEnum.CLOSED || this.props.status === TicketStatusEnum.CANCELLED) {
			throw new ApiError(httpStatus[409].statusCode, 'No se puede editar un ticket cerrado o cancelado.')
		}
		if (fields.title !== undefined) {
			this.props.title = Ticket.validateTitle(fields.title)
		}
		if (fields.description !== undefined) {
			this.props.description = Ticket.validateDescription(fields.description)
		}
		if (fields.priority !== undefined) {
			this.props.priority = Ticket.validatePriority(fields.priority)
		}
		if (fields.locationId !== undefined) {
			this.props.locationId = fields.locationId
		}
		if (fields.locationDetail !== undefined) {
			this.props.locationDetail = fields.locationDetail?.trim() || null
		}
		if (fields.contactPhone !== undefined) {
			this.props.contactPhone = fields.contactPhone?.trim() || null
		}
		if (fields.deviceId !== undefined) {
			this.props.deviceId = fields.deviceId
		}
		if (fields.softwareId !== undefined) {
			this.props.softwareId = fields.softwareId
		}
		if (fields.knownErrorId !== undefined) {
			this.props.knownErrorId = fields.knownErrorId
		}
		if (fields.customFields !== undefined) {
			this.props.customFields = { ...fields.customFields }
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
		if (this.props.status !== TicketStatusEnum.PENDING_APPROVAL) {
			throw new ApiError(
				httpStatus[409].statusCode,
				'Solo se pueden aprobar tickets que estén pendientes de aprobación.'
			)
		}
		this.props.status = TicketStatusEnum.OPEN
		this.props.firstResponseDueAt = addBusinessMinutes(now, firstResponseMinutes)
		this.props.resolutionDueAt = addBusinessMinutes(now, resolutionMinutes)
		this.props.slaStatus = TicketSlaStatusEnum.ON_TRACK
		this.bump(now)
	}

	reject({ reason, now = new Date() }: { reason?: string; now?: Date }): void {
		if (this.props.status !== TicketStatusEnum.PENDING_APPROVAL) {
			throw new ApiError(
				httpStatus[409].statusCode,
				'Solo se pueden rechazar tickets que estén pendientes de aprobación.'
			)
		}
		this.props.status = TicketStatusEnum.CANCELLED
		this.props.cancellationReason = reason?.trim() || 'Solicitud rechazada por el aprobador.'
		this.props.firstResponseDueAt = null
		this.props.resolutionDueAt = null
		this.props.slaPausedAt = null
		this.bump(now)
	}

	claim({
		actorUserId,
		actorInAssignedUnit,
		allowFirstContactResolution,
		isAdmin,
		canManageCrossUnit,
		now = new Date()
	}: {
		actorUserId: string
		actorInAssignedUnit: boolean
		allowFirstContactResolution: boolean
		isAdmin: boolean
		canManageCrossUnit: boolean
		now?: Date
	}): void {
		const nonClaimableStatuses = new Set<TicketStatusEnum>([
			TicketStatusEnum.PENDING_APPROVAL,
			TicketStatusEnum.RESOLVED,
			TicketStatusEnum.CLOSED,
			TicketStatusEnum.CANCELLED
		])
		if (nonClaimableStatuses.has(this.props.status)) {
			throw new ApiError(
				httpStatus[409].statusCode,
				`No se puede tomar un ticket en estado "${this.props.status}".`
			)
		}
		if (this.props.assignedToUserId && this.props.assignedToUserId !== actorUserId) {
			throw new ApiError(httpStatus[409].statusCode, 'El ticket ya está asignado a otro especialista.')
		}
		if (!actorInAssignedUnit && !isAdmin && !canManageCrossUnit && !allowFirstContactResolution) {
			throw new ForbiddenError(
				'Esta plantilla no permite resolución en primer contacto fuera de la unidad asignada.'
			)
		}

		this.props.assignedToUserId = actorUserId
		this.props.firstRespondedAt = this.props.firstRespondedAt ?? now
		if (!actorInAssignedUnit && allowFirstContactResolution) {
			this.props.resolvedByFirstContact = true
		}
		if (this.props.status === TicketStatusEnum.OPEN) {
			this.props.status = TicketStatusEnum.IN_PROGRESS
		}
		this.bump(now)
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
			this.props.status === TicketStatusEnum.CLOSED ||
			this.props.status === TicketStatusEnum.CANCELLED ||
			this.props.status === TicketStatusEnum.RESOLVED
		) {
			throw new ApiError(
				httpStatus[409].statusCode,
				`No se puede reasignar un ticket en estado "${this.props.status}".`
			)
		}

		if (assignedUnidadId !== undefined) {
			this.props.assignedUnidadId = assignedUnidadId
		}
		this.props.assignedToUserId = assignedToUserId

		if (assignedToUserId && this.props.status === TicketStatusEnum.OPEN) {
			this.props.status = TicketStatusEnum.IN_PROGRESS
			this.props.firstRespondedAt = this.props.firstRespondedAt ?? now
		} else if (!assignedToUserId && this.props.status === TicketStatusEnum.IN_PROGRESS) {
			this.props.status = TicketStatusEnum.OPEN
		}
		this.bump(now)
	}

	pauseForUser({ now = new Date() }: { now?: Date } = {}): void {
		if (this.props.status !== TicketStatusEnum.OPEN && this.props.status !== TicketStatusEnum.IN_PROGRESS) {
			throw new ApiError(
				httpStatus[409].statusCode,
				'Solo se puede pausar en espera del usuario un ticket abierto o en progreso.'
			)
		}
		this.props.status = TicketStatusEnum.WAITING_USER
		this.props.slaPausedAt = now
		this.props.slaStatus = TicketSlaStatusEnum.PAUSED
		this.bump(now)
	}

	resumeFromUser({ now = new Date() }: { now?: Date } = {}): number {
		if (this.props.status !== TicketStatusEnum.WAITING_USER) {
			throw new ApiError(
				httpStatus[409].statusCode,
				'Solo se puede reanudar un ticket que esté en espera del usuario.'
			)
		}
		const pausedDeltaMinutes = this.applyPauseShift(now)
		this.props.status = this.props.assignedToUserId ? TicketStatusEnum.IN_PROGRESS : TicketStatusEnum.OPEN
		this.props.slaStatus = computeSlaStatus({
			now,
			createdAt: this.props.createdAt,
			resolutionDueAt: this.props.resolutionDueAt,
			pausedAt: null,
			resolvedAt: null
		})
		this.bump(now)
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
			this.props.status === TicketStatusEnum.RESOLVED ||
			this.props.status === TicketStatusEnum.CLOSED ||
			this.props.status === TicketStatusEnum.CANCELLED
		) {
			throw new ApiError(
				httpStatus[409].statusCode,
				`No se puede redirigir un ticket en estado "${this.props.status}".`
			)
		}

		this.props.templateId = templateId
		this.props.areaId = areaId
		this.props.categoryId = categoryId
		this.props.type = Ticket.validateType(type)
		this.props.priority = Ticket.validatePriority(priority)
		this.props.assignedUnidadId = assignedUnidadId
		this.props.assignedToUserId = null

		if (this.props.status !== TicketStatusEnum.PENDING_APPROVAL) {
			this.props.status = TicketStatusEnum.OPEN
			this.props.slaPausedAt = null
			if (firstResponseMinutes !== undefined) {
				this.props.firstResponseDueAt = addBusinessMinutes(now, firstResponseMinutes)
			}
			if (resolutionMinutes !== undefined) {
				this.props.resolutionDueAt = addBusinessMinutes(now, resolutionMinutes)
			}
			this.props.slaStatus = computeSlaStatus({
				now,
				createdAt: this.props.createdAt,
				resolutionDueAt: this.props.resolutionDueAt,
				pausedAt: null,
				resolvedAt: null
			})
		}

		this.bump(now)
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
			this.props.status !== TicketStatusEnum.OPEN &&
			this.props.status !== TicketStatusEnum.IN_PROGRESS &&
			this.props.status !== TicketStatusEnum.WAITING_USER
		) {
			throw new ApiError(
				httpStatus[409].statusCode,
				`No se puede resolver un ticket en estado "${this.props.status}".`
			)
		}
		const trimmedSummary = resolutionSummary?.trim()
		if (!trimmedSummary) {
			throw new InvalidArgumentError('Debe indicar un resumen de la resolución.')
		}
		if (this.props.status === TicketStatusEnum.WAITING_USER) {
			this.applyPauseShift(now)
		}
		if (knownErrorId !== undefined) {
			this.props.knownErrorId = knownErrorId
		}
		this.props.resolutionSummary = trimmedSummary
		this.props.status = TicketStatusEnum.RESOLVED
		this.props.firstRespondedAt = this.props.firstRespondedAt ?? now
		this.props.resolvedAt = now
		this.props.autoCloseAt = addBusinessDays(now, AUTO_CLOSE_BUSINESS_DAYS)
		this.props.csatExpiresAt = addBusinessDays(now, CSAT_EXPIRATION_BUSINESS_DAYS)
		this.props.slaStatus = computeSlaStatus({
			now,
			createdAt: this.props.createdAt,
			resolutionDueAt: this.props.resolutionDueAt,
			pausedAt: null,
			resolvedAt: now
		})
		this.bump(now)
	}

	reopen({ now = new Date() }: { now?: Date } = {}): void {
		if (this.props.status !== TicketStatusEnum.RESOLVED) {
			throw new ApiError(httpStatus[409].statusCode, 'Solo se pueden reabrir tickets en estado resuelto.')
		}
		this.props.status = this.props.assignedToUserId ? TicketStatusEnum.IN_PROGRESS : TicketStatusEnum.OPEN
		this.props.resolvedAt = null
		this.props.autoCloseAt = null
		this.props.csatExpiresAt = null
		this.props.resolutionSummary = null
		this.props.slaStatus = computeSlaStatus({
			now,
			createdAt: this.props.createdAt,
			resolutionDueAt: this.props.resolutionDueAt,
			pausedAt: null,
			resolvedAt: null
		})
		this.bump(now)
	}

	close({ now = new Date() }: { now?: Date } = {}): void {
		if (this.props.status !== TicketStatusEnum.RESOLVED) {
			throw new ApiError(httpStatus[409].statusCode, 'Solo se pueden cerrar tickets que estén resueltos.')
		}
		this.props.status = TicketStatusEnum.CLOSED
		this.props.closedAt = now
		this.props.autoCloseAt = null
		this.bump(now)
	}

	cancel({ reason, now = new Date() }: { reason: string; now?: Date }): void {
		if (this.props.status === TicketStatusEnum.CLOSED || this.props.status === TicketStatusEnum.CANCELLED) {
			throw new ApiError(httpStatus[409].statusCode, 'El ticket ya se encuentra cerrado o cancelado.')
		}
		const trimmedReason = reason?.trim()
		if (!trimmedReason) {
			throw new InvalidArgumentError('Debe indicar el motivo de cancelación del ticket.')
		}
		this.props.status = TicketStatusEnum.CANCELLED
		this.props.cancellationReason = trimmedReason
		this.props.slaPausedAt = null
		this.props.autoCloseAt = null
		this.bump(now)
	}

	submitCsat({ rating, comment, now = new Date() }: { rating: number; comment?: string | null; now?: Date }): void {
		if (this.props.status !== TicketStatusEnum.RESOLVED && this.props.status !== TicketStatusEnum.CLOSED) {
			throw new ApiError(httpStatus[409].statusCode, 'Solo se puede calificar un ticket resuelto o cerrado.')
		}
		if (this.props.csatRating !== null) {
			throw new ApiError(httpStatus[409].statusCode, 'Este ticket ya fue calificado anteriormente.')
		}
		if (this.props.csatExpiresAt && now.getTime() > this.props.csatExpiresAt.getTime()) {
			throw new ApiError(httpStatus[409].statusCode, 'El plazo para calificar este ticket ha expirado.')
		}
		if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
			throw new InvalidArgumentError('La calificación debe ser un número entero entre 1 y 5.')
		}
		this.props.csatRating = rating
		this.props.csatComment = comment?.trim() || null
		this.bump(now)
	}

	private applyPauseShift(now: Date): number {
		if (!this.props.slaPausedAt) {
			return 0
		}
		const pausedDeltaMinutes = diffBusinessMinutes(this.props.slaPausedAt, now)
		if (pausedDeltaMinutes > 0) {
			if (this.props.firstResponseDueAt && !this.props.firstRespondedAt) {
				this.props.firstResponseDueAt = addBusinessMinutes(this.props.firstResponseDueAt, pausedDeltaMinutes)
			}
			if (this.props.resolutionDueAt) {
				this.props.resolutionDueAt = addBusinessMinutes(this.props.resolutionDueAt, pausedDeltaMinutes)
			}
			this.props.slaPausedMinutes += pausedDeltaMinutes
		}
		this.props.slaPausedAt = null
		return pausedDeltaMinutes
	}

	private static validateTitle(title: string): string {
		const trimmed = title?.trim() ?? ''
		if (trimmed.length < 3 || trimmed.length > 200) {
			throw new InvalidArgumentError('El título del ticket debe tener entre 3 y 200 caracteres.')
		}
		return trimmed
	}

	private static validateDescription(description: string): string {
		const trimmed = description?.trim() ?? ''
		if (trimmed.length === 0) {
			throw new InvalidArgumentError('La descripción del ticket es obligatoria.')
		}
		return trimmed
	}

	private static validateType(type: string): TicketTypeEnum {
		if (!VALID_TYPES.has(type)) {
			throw new InvalidArgumentError(`Tipo de ticket inválido: "${type}".`)
		}
		return type as TicketTypeEnum
	}

	private static validatePriority(priority: string): TicketPriorityEnum {
		if (!VALID_PRIORITIES.has(priority)) {
			throw new InvalidArgumentError(`Prioridad de ticket inválida: "${priority}".`)
		}
		return priority as TicketPriorityEnum
	}
}

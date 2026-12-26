import { randomUUID } from 'node:crypto'
import { Op, type WhereOptions } from 'sequelize'
import { ApiError } from '../../../../Shared/domain/errors/ApiError'
import { OptimisticConcurrencyError } from '../../../../Shared/domain/errors/OptimisticConcurrencyError'
import httpStatus from '../../../../Shared/infrastructure/utils/http-status'
import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import { TicketApprovalStatusEnum, TicketSlaStatusEnum, TicketStatusEnum } from '../../../domain/TicketEnums'
import { TicketAreaModel } from '../../../Catalog/infrastructure/sequelize/TicketAreaSchema'
import { TicketTemplateModel } from '../../../Catalog/infrastructure/sequelize/TicketTemplateSchema'
import { TicketRepository, type CreateTicketWithRecordsParams } from '../../domain/repository/TicketRepository'
import type {
	CreateTicketActivityInput,
	TicketActivityDto,
	TicketApprovalDto,
	TicketAttachmentDto,
	TicketChecklistItemDto,
	TicketCommentDto,
	TicketDashboardFilters,
	TicketDashboardMetricsDto,
	TicketDetailDto,
	TicketDto,
	TicketListFilters,
	TicketListResult,
	TicketLookupDeviceDto,
	TicketLookupEmployeeDto,
	TicketLookupLocationDto
} from '../../domain/entity/Ticket.dto'
import { TicketModel } from './TicketSchema'
import { TicketApprovalModel } from './TicketApprovalSchema'
import { TicketCommentModel } from './TicketCommentSchema'
import { TicketAttachmentModel } from './TicketAttachmentSchema'
import { TicketChecklistItemModel } from './TicketChecklistItemSchema'
import { TicketActivityModel } from './TicketActivitySchema'

export class SequelizeTicketRepository extends TicketRepository {
	async nextCode(year: number): Promise<string> {
		const prefix = `TK-${year}-`
		const latest = await TicketModel.findOne({
			where: {
				code: { [Op.like]: `${prefix}%` }
			},
			attributes: ['code'],
			order: [['code', 'DESC']]
		})

		let nextSeq = 1
		if (latest?.code) {
			const suffix = latest.code.slice(prefix.length)
			const parsed = Number.parseInt(suffix, 10)
			if (Number.isFinite(parsed) && parsed >= 1) {
				nextSeq = parsed + 1
			}
		}

		return `${prefix}${String(nextSeq).padStart(5, '0')}`
	}

	async createWithInitialRecords(params: CreateTicketWithRecordsParams): Promise<TicketDetailDto> {
		const transaction = await sequelize.transaction()
		try {
			const now = params.ticket.createdAt
			const createdTicket = await TicketModel.create(params.ticket, { transaction })

			const approvals: TicketApprovalDto[] = []
			if (params.approval) {
				const approvalRow = await TicketApprovalModel.create(
					{
						id: randomUUID(),
						ticketId: createdTicket.id,
						approverUserId: params.approval.approverUserId,
						approverUnidadId: params.approval.approverUnidadId,
						status: params.approval.status,
						comment: params.approval.comment,
						decidedByUserId: params.approval.decidedByUserId,
						decidedAt: params.approval.decidedAt,
						createdAt: now,
						updatedAt: now
					},
					{ transaction }
				)
				approvals.push(approvalRow.get({ plain: true }))
			}

			const checklist: TicketChecklistItemDto[] = []
			for (let idx = 0; idx < params.checklistTitles.length; idx += 1) {
				const title = params.checklistTitles[idx].trim()
				if (!title) continue
				const item = await TicketChecklistItemModel.create(
					{
						id: randomUUID(),
						ticketId: createdTicket.id,
						title: title.slice(0, 255),
						isCompleted: false,
						completedByUserId: null,
						completedAt: null,
						position: idx,
						createdAt: now,
						updatedAt: now
					},
					{ transaction }
				)
				checklist.push(item.get({ plain: true }))
			}

			const activityRow = await TicketActivityModel.create(
				{
					id: randomUUID(),
					ticketId: createdTicket.id,
					actorUserId: params.activity.actorUserId,
					activityType: params.activity.activityType,
					description: params.activity.description,
					metadata: params.activity.metadata ?? {},
					createdAt: now
				},
				{ transaction }
			)

			await transaction.commit()

			return {
				...createdTicket.get({ plain: true }),
				approvals,
				comments: [],
				attachments: [],
				checklist,
				activities: [activityRow.get({ plain: true })]
			}
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}

	async save(
		ticket: TicketDto,
		expectedVersion: number,
		activity?: CreateTicketActivityInput,
		approvalUpdate?: {
			approvalId: string
			status: TicketApprovalDto['status']
			comment: string | null
			decidedByUserId: string
			decidedAt: Date
		}
	): Promise<TicketDto> {
		const transaction = await sequelize.transaction()
		try {
			const [affected] = await TicketModel.update(ticket, {
				where: { id: ticket.id, version: expectedVersion },
				transaction
			})

			if (affected === 0) {
				const exists = await TicketModel.findByPk(ticket.id, { attributes: ['id'], transaction })
				if (!exists) {
					throw new ApiError(httpStatus[404].statusCode, `El ticket <${ticket.id}> no existe.`)
				}
				throw new OptimisticConcurrencyError()
			}

			if (approvalUpdate) {
				await TicketApprovalModel.update(
					{
						status: approvalUpdate.status,
						comment: approvalUpdate.comment,
						decidedByUserId: approvalUpdate.decidedByUserId,
						decidedAt: approvalUpdate.decidedAt,
						updatedAt: approvalUpdate.decidedAt
					},
					{
						where: { id: approvalUpdate.approvalId, ticketId: ticket.id },
						transaction
					}
				)
			}

			if (activity) {
				await TicketActivityModel.create(
					{
						id: randomUUID(),
						ticketId: ticket.id,
						actorUserId: activity.actorUserId,
						activityType: activity.activityType,
						description: activity.description,
						metadata: activity.metadata ?? {},
						createdAt: ticket.updatedAt
					},
					{ transaction }
				)
			}

			await transaction.commit()
			const refreshed = await TicketModel.findByPk(ticket.id)
			return refreshed!.get({ plain: true })
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}

	async findById(id: string): Promise<TicketDto | null> {
		const row = await TicketModel.findByPk(id)
		return row ? row.get({ plain: true }) : null
	}

	async findDetailById(id: string, options?: { includeInternalComments?: boolean }): Promise<TicketDetailDto | null> {
		const row = await TicketModel.findByPk(id)
		if (!row) return null

		const includeInternal = options?.includeInternalComments ?? false

		const [approvals, comments, attachments, checklist, activities] = await Promise.all([
			TicketApprovalModel.findAll({
				where: { ticketId: id },
				order: [['createdAt', 'DESC']]
			}),
			TicketCommentModel.findAll({
				where: includeInternal ? { ticketId: id } : { ticketId: id, isInternal: false },
				order: [['createdAt', 'ASC']]
			}),
			TicketAttachmentModel.findAll({
				where: { ticketId: id },
				order: [['createdAt', 'ASC']]
			}),
			TicketChecklistItemModel.findAll({
				where: { ticketId: id },
				order: [
					['position', 'ASC'],
					['createdAt', 'ASC']
				]
			}),
			TicketActivityModel.findAll({
				where: { ticketId: id },
				order: [['createdAt', 'DESC']]
			})
		])

		return {
			...row.get({ plain: true }),
			approvals: approvals.map(r => r.get({ plain: true })),
			comments: comments.map(r => r.get({ plain: true })),
			attachments: attachments.map(r => r.get({ plain: true })),
			checklist: checklist.map(r => r.get({ plain: true })),
			activities: activities.map(r => r.get({ plain: true }))
		}
	}

	async list(filters: TicketListFilters): Promise<TicketListResult> {
		const page = Math.max(1, Math.floor(filters.page ?? 1))
		const pageSize = Math.min(100, Math.max(1, Math.floor(filters.pageSize ?? 20)))
		const offset = (page - 1) * pageSize

		const whereConditions: WhereOptions<TicketDto>[] = []

		if (filters.status) {
			whereConditions.push({ status: filters.status as TicketDto['status'] })
		}
		if (filters.areaId) {
			whereConditions.push({ areaId: filters.areaId })
		}
		if (filters.categoryId) {
			whereConditions.push({ categoryId: filters.categoryId })
		}
		if (filters.priority) {
			whereConditions.push({ priority: filters.priority as TicketDto['priority'] })
		}
		if (filters.slaStatus) {
			whereConditions.push({ slaStatus: filters.slaStatus as TicketDto['slaStatus'] })
		}
		if (filters.assignedUnidadId) {
			whereConditions.push({ assignedUnidadId: filters.assignedUnidadId })
		}
		if (filters.assignedToUserId) {
			whereConditions.push({ assignedToUserId: filters.assignedToUserId })
		}
		if (filters.search?.trim()) {
			const term = `%${filters.search.trim()}%`
			whereConditions.push({
				[Op.or]: [{ code: { [Op.iLike]: term } }, { title: { [Op.iLike]: term } }]
			})
		}

		const effectiveUnidadIds =
			filters.accessibleUnidadIds.length > 0
				? filters.accessibleUnidadIds
				: filters.actorUnidadId
					? [filters.actorUnidadId]
					: []

		switch (filters.view) {
			case 'my': {
				whereConditions.push({ reporterUserId: filters.actorUserId })
				break
			}
			case 'assigned': {
				whereConditions.push({ assignedToUserId: filters.actorUserId })
				break
			}
			case 'queue': {
				if (!filters.isAdmin && !filters.canManageCrossUnit) {
					if (effectiveUnidadIds.length === 0) {
						return { data: [], total: 0, page, pageSize }
					}
					whereConditions.push({ assignedUnidadId: { [Op.in]: effectiveUnidadIds } })
				}
				if (!filters.status) {
					whereConditions.push({
						status: { [Op.in]: [TicketStatusEnum.OPEN, TicketStatusEnum.IN_PROGRESS] }
					})
				}
				break
			}
			case 'approvals': {
				const approvalOr: WhereOptions<TicketApprovalDto>[] = [{ approverUserId: filters.actorUserId }]
				if (effectiveUnidadIds.length > 0) {
					approvalOr.push({ approverUnidadId: { [Op.in]: effectiveUnidadIds } })
				}
				const pendingApprovals = await TicketApprovalModel.findAll({
					where: {
						status: TicketApprovalStatusEnum.PENDING,
						...(filters.isAdmin || filters.canManageCrossUnit ? {} : { [Op.or]: approvalOr })
					},
					attributes: ['ticketId']
				})
				const ticketIds = [...new Set(pendingApprovals.map(a => a.ticketId))]
				if (ticketIds.length === 0) {
					return { data: [], total: 0, page, pageSize }
				}
				whereConditions.push({ id: { [Op.in]: ticketIds } })
				break
			}
			case 'all':
			default: {
				if (!filters.isAdmin && !filters.canManageCrossUnit) {
					const visibilityOr: WhereOptions<TicketDto>[] = [
						{ reporterUserId: filters.actorUserId },
						{ assignedToUserId: filters.actorUserId }
					]
					if (effectiveUnidadIds.length > 0) {
						visibilityOr.push({ assignedUnidadId: { [Op.in]: effectiveUnidadIds } })
					}
					whereConditions.push({ [Op.or]: visibilityOr })
				}
				break
			}
		}

		const where: WhereOptions<TicketDto> = whereConditions.length > 0 ? { [Op.and]: whereConditions } : {}
		const { rows, count } = await TicketModel.findAndCountAll({
			where,
			limit: pageSize,
			offset,
			order: [['createdAt', 'DESC']]
		})

		return {
			data: rows.map(r => r.get({ plain: true })),
			total: count,
			page,
			pageSize
		}
	}

	async addComment(
		comment: Omit<TicketCommentDto, 'id' | 'createdAt' | 'updatedAt'>,
		activity?: CreateTicketActivityInput
	): Promise<TicketCommentDto> {
		const transaction = await sequelize.transaction()
		try {
			const now = new Date()
			const created = await TicketCommentModel.create(
				{
					id: randomUUID(),
					ticketId: comment.ticketId,
					authorUserId: comment.authorUserId,
					body: comment.body,
					isInternal: comment.isInternal,
					createdAt: now,
					updatedAt: now
				},
				{ transaction }
			)

			if (activity) {
				await TicketActivityModel.create(
					{
						id: randomUUID(),
						ticketId: comment.ticketId,
						actorUserId: activity.actorUserId,
						activityType: activity.activityType,
						description: activity.description,
						metadata: activity.metadata ?? {},
						createdAt: now
					},
					{ transaction }
				)
			}

			await transaction.commit()
			return created.get({ plain: true })
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}

	async addAttachment(
		attachment: Omit<TicketAttachmentDto, 'id' | 'createdAt' | 'updatedAt'>,
		activity?: CreateTicketActivityInput
	): Promise<TicketAttachmentDto> {
		const transaction = await sequelize.transaction()
		try {
			const now = new Date()
			const created = await TicketAttachmentModel.create(
				{
					id: randomUUID(),
					ticketId: attachment.ticketId,
					commentId: attachment.commentId,
					uploadedByUserId: attachment.uploadedByUserId,
					originalName: attachment.originalName,
					storedPath: attachment.storedPath,
					mimeType: attachment.mimeType,
					sizeBytes: attachment.sizeBytes,
					createdAt: now,
					updatedAt: now
				},
				{ transaction }
			)

			if (activity) {
				await TicketActivityModel.create(
					{
						id: randomUUID(),
						ticketId: attachment.ticketId,
						actorUserId: activity.actorUserId,
						activityType: activity.activityType,
						description: activity.description,
						metadata: activity.metadata ?? {},
						createdAt: now
					},
					{ transaction }
				)
			}

			await transaction.commit()
			return created.get({ plain: true })
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}

	async findAttachmentById(ticketId: string, attachmentId: string): Promise<TicketAttachmentDto | null> {
		const row = await TicketAttachmentModel.findOne({
			where: { id: attachmentId, ticketId }
		})
		return row ? row.get({ plain: true }) : null
	}

	async updateChecklistItem(params: {
		ticketId: string
		itemId: string
		isCompleted: boolean
		completedByUserId: string | null
		completedAt: Date | null
	}): Promise<TicketChecklistItemDto | null> {
		const item = await TicketChecklistItemModel.findOne({
			where: { id: params.itemId, ticketId: params.ticketId }
		})
		if (!item) return null

		await item.update({
			isCompleted: params.isCompleted,
			completedByUserId: params.isCompleted ? params.completedByUserId : null,
			completedAt: params.isCompleted ? params.completedAt : null,
			updatedAt: new Date()
		})
		return item.get({ plain: true })
	}

	async recordActivity(ticketId: string, activity: CreateTicketActivityInput): Promise<TicketActivityDto> {
		const created = await TicketActivityModel.create({
			id: randomUUID(),
			ticketId,
			actorUserId: activity.actorUserId,
			activityType: activity.activityType,
			description: activity.description,
			metadata: activity.metadata ?? {},
			createdAt: new Date()
		})
		return created.get({ plain: true })
	}

	async findActiveForSlaEvaluation(limit = 500): Promise<TicketDto[]> {
		const rows = await TicketModel.findAll({
			where: {
				status: { [Op.in]: [TicketStatusEnum.OPEN, TicketStatusEnum.IN_PROGRESS] },
				resolutionDueAt: { [Op.ne]: null },
				slaPausedAt: null
			},
			order: [['resolutionDueAt', 'ASC']],
			limit
		})
		return rows.map(row => row.get({ plain: true }))
	}

	async findResolvedReadyForAutoClose(now: Date, limit = 500): Promise<TicketDto[]> {
		const rows = await TicketModel.findAll({
			where: {
				status: TicketStatusEnum.RESOLVED,
				autoCloseAt: { [Op.lte]: now }
			},
			order: [['autoCloseAt', 'ASC']],
			limit
		})
		return rows.map(row => row.get({ plain: true }))
	}

	async getDashboardMetrics(filters: TicketDashboardFilters): Promise<TicketDashboardMetricsDto> {
		const emptyDistribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
		const period = {
			from: filters.from ? filters.from.toISOString() : null,
			to: filters.to ? filters.to.toISOString() : null
		}

		if (!filters.isAdmin && !filters.canManageCrossUnit && filters.accessibleUnidadIds.length === 0) {
			return {
				period,
				totals: {
					total: 0,
					pendingApproval: 0,
					open: 0,
					inProgress: 0,
					waitingUser: 0,
					resolved: 0,
					closed: 0,
					cancelled: 0
				},
				sla: {
					onTrack: 0,
					atRisk: 0,
					breached: 0,
					paused: 0,
					met: 0,
					complianceRatePercent: 0
				},
				csat: {
					responses: 0,
					averageRating: null,
					distribution: emptyDistribution
				},
				fcr: {
					resolvedTotal: 0,
					resolvedByFirstContact: 0,
					fcrRatePercent: 0
				},
				avgResolutionMinutes: null,
				byStatus: [],
				byPriority: [],
				byArea: [],
				byUnidad: [],
				topTemplates: []
			}
		}

		const whereConditions: WhereOptions<TicketDto>[] = []
		if (filters.from && filters.to) {
			whereConditions.push({ createdAt: { [Op.between]: [filters.from, filters.to] } })
		} else if (filters.from) {
			whereConditions.push({ createdAt: { [Op.gte]: filters.from } })
		} else if (filters.to) {
			whereConditions.push({ createdAt: { [Op.lte]: filters.to } })
		}
		if (filters.areaId) {
			whereConditions.push({ areaId: filters.areaId })
		}
		if (filters.assignedUnidadId) {
			whereConditions.push({ assignedUnidadId: filters.assignedUnidadId })
		} else if (!filters.isAdmin && !filters.canManageCrossUnit) {
			whereConditions.push({ assignedUnidadId: { [Op.in]: filters.accessibleUnidadIds } })
		}

		const where: WhereOptions<TicketDto> = whereConditions.length > 0 ? { [Op.and]: whereConditions } : {}

		const rows = await TicketModel.findAll({
			where,
			attributes: [
				'id',
				'areaId',
				'templateId',
				'assignedUnidadId',
				'priority',
				'status',
				'slaStatus',
				'slaPausedMinutes',
				'csatRating',
				'resolvedByFirstContact',
				'createdAt',
				'resolvedAt'
			]
		})

		const tickets = rows.map(row => row.get({ plain: true }))
		const areaIds = [...new Set(tickets.map(t => t.areaId).filter(Boolean))]
		const templateIds = [...new Set(tickets.map(t => t.templateId).filter(Boolean))]
		const unidadIds = [...new Set(tickets.map(t => t.assignedUnidadId).filter((id): id is string => Boolean(id)))]

		const models = sequelize.models as SequelizeModels
		const [areas, templates, unidades] = await Promise.all([
			areaIds.length > 0
				? TicketAreaModel.findAll({
						where: { id: { [Op.in]: areaIds } },
						attributes: ['id', 'name', 'code']
					})
				: Promise.resolve([]),
			templateIds.length > 0
				? TicketTemplateModel.findAll({
						where: { id: { [Op.in]: templateIds } },
						attributes: ['id', 'name']
					})
				: Promise.resolve([]),
			unidadIds.length > 0
				? models.Unidad.findAll({
						where: { id: { [Op.in]: unidadIds } },
						attributes: ['id', 'name']
					})
				: Promise.resolve([])
		])

		const areaMap = new Map<string, { name: string; code: string }>()
		for (const area of areas) {
			const plain = area.get({ plain: true })
			areaMap.set(plain.id, { name: plain.name, code: plain.code })
		}
		const templateMap = new Map<string, string>()
		for (const tpl of templates) {
			const plain = tpl.get({ plain: true })
			templateMap.set(plain.id, plain.name)
		}
		const unidadMap = new Map<string, string>()
		for (const unit of unidades) {
			const plain = unit.get({ plain: true }) as { id: string; name: string }
			unidadMap.set(plain.id, plain.name)
		}

		const totals = {
			total: tickets.length,
			pendingApproval: 0,
			open: 0,
			inProgress: 0,
			waitingUser: 0,
			resolved: 0,
			closed: 0,
			cancelled: 0
		}
		const sla = {
			onTrack: 0,
			atRisk: 0,
			breached: 0,
			paused: 0,
			met: 0,
			complianceRatePercent: 0
		}
		const distribution: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }
		let csatResponses = 0
		let csatSum = 0
		let fcrCount = 0
		let resolutionMinutesSum = 0
		let resolutionMinutesCount = 0

		const statusCounts = new Map<string, number>()
		const priorityCounts = new Map<string, number>()
		const areaAgg = new Map<
			string,
			{ areaId: string; areaName: string; areaCode: string; count: number; breached: number }
		>()
		const unidadAgg = new Map<
			string,
			{ unidadId: string | null; unidadName: string | null; openCount: number; breachedCount: number }
		>()
		const templateCounts = new Map<string, number>()

		for (const t of tickets) {
			statusCounts.set(t.status, (statusCounts.get(t.status) ?? 0) + 1)
			priorityCounts.set(t.priority, (priorityCounts.get(t.priority) ?? 0) + 1)
			templateCounts.set(t.templateId, (templateCounts.get(t.templateId) ?? 0) + 1)

			switch (t.status) {
				case TicketStatusEnum.PENDING_APPROVAL:
					totals.pendingApproval += 1
					break
				case TicketStatusEnum.OPEN:
					totals.open += 1
					break
				case TicketStatusEnum.IN_PROGRESS:
					totals.inProgress += 1
					break
				case TicketStatusEnum.WAITING_USER:
					totals.waitingUser += 1
					break
				case TicketStatusEnum.RESOLVED:
					totals.resolved += 1
					break
				case TicketStatusEnum.CLOSED:
					totals.closed += 1
					break
				case TicketStatusEnum.CANCELLED:
					totals.cancelled += 1
					break
			}

			switch (t.slaStatus) {
				case TicketSlaStatusEnum.ON_TRACK:
					sla.onTrack += 1
					break
				case TicketSlaStatusEnum.AT_RISK:
					sla.atRisk += 1
					break
				case TicketSlaStatusEnum.BREACHED:
					sla.breached += 1
					break
				case TicketSlaStatusEnum.PAUSED:
					sla.paused += 1
					break
				case TicketSlaStatusEnum.MET:
					sla.met += 1
					break
			}

			if (
				(t.status === TicketStatusEnum.RESOLVED || t.status === TicketStatusEnum.CLOSED) &&
				t.resolvedByFirstContact
			) {
				fcrCount += 1
			}

			if (t.resolvedAt) {
				const createdMs = new Date(t.createdAt).getTime()
				const resolvedMs = new Date(t.resolvedAt).getTime()
				const rawMinutes = (resolvedMs - createdMs) / 60_000
				const effectiveMinutes = Math.max(0, rawMinutes - (t.slaPausedMinutes ?? 0))
				resolutionMinutesSum += effectiveMinutes
				resolutionMinutesCount += 1
			}

			if (t.csatRating !== null && t.csatRating >= 1 && t.csatRating <= 5) {
				const key = t.csatRating as 1 | 2 | 3 | 4 | 5
				distribution[key] += 1
				csatResponses += 1
				csatSum += key
			}

			const areaMeta = areaMap.get(t.areaId)
			const existingArea = areaAgg.get(t.areaId) ?? {
				areaId: t.areaId,
				areaName: areaMeta?.name ?? t.areaId,
				areaCode: areaMeta?.code ?? '',
				count: 0,
				breached: 0
			}
			existingArea.count += 1
			if (t.slaStatus === TicketSlaStatusEnum.BREACHED) {
				existingArea.breached += 1
			}
			areaAgg.set(t.areaId, existingArea)

			const unitKey = t.assignedUnidadId ?? '__UNASSIGNED__'
			const existingUnit = unidadAgg.get(unitKey) ?? {
				unidadId: t.assignedUnidadId ?? null,
				unidadName: t.assignedUnidadId ? (unidadMap.get(t.assignedUnidadId) ?? t.assignedUnidadId) : null,
				openCount: 0,
				breachedCount: 0
			}
			if (
				t.status === TicketStatusEnum.OPEN ||
				t.status === TicketStatusEnum.IN_PROGRESS ||
				t.status === TicketStatusEnum.WAITING_USER
			) {
				existingUnit.openCount += 1
			}
			if (t.slaStatus === TicketSlaStatusEnum.BREACHED) {
				existingUnit.breachedCount += 1
			}
			unidadAgg.set(unitKey, existingUnit)
		}

		const slaResolvedDenominator = sla.met + sla.breached
		sla.complianceRatePercent =
			slaResolvedDenominator > 0 ? Math.round((sla.met / slaResolvedDenominator) * 10000) / 100 : 0

		const resolvedTotal = totals.resolved + totals.closed
		const fcrRatePercent = resolvedTotal > 0 ? Math.round((fcrCount / resolvedTotal) * 10000) / 100 : 0

		return {
			period,
			totals,
			sla,
			csat: {
				responses: csatResponses,
				averageRating: csatResponses > 0 ? Math.round((csatSum / csatResponses) * 100) / 100 : null,
				distribution
			},
			fcr: {
				resolvedTotal,
				resolvedByFirstContact: fcrCount,
				fcrRatePercent
			},
			avgResolutionMinutes:
				resolutionMinutesCount > 0
					? Math.round((resolutionMinutesSum / resolutionMinutesCount) * 100) / 100
					: null,
			byStatus: [...statusCounts.entries()]
				.map(([status, count]) => ({ status, count }))
				.sort((a, b) => b.count - a.count),
			byPriority: [...priorityCounts.entries()]
				.map(([priority, count]) => ({ priority, count }))
				.sort((a, b) => b.count - a.count),
			byArea: [...areaAgg.values()].sort((a, b) => b.count - a.count),
			byUnidad: [...unidadAgg.values()].sort(
				(a, b) => b.openCount - a.openCount || b.breachedCount - a.breachedCount
			),
			topTemplates: [...templateCounts.entries()]
				.map(([templateId, count]) => ({
					templateId,
					templateName: templateMap.get(templateId) ?? templateId,
					count
				}))
				.sort((a, b) => b.count - a.count)
				.slice(0, 10)
		}
	}

	async findEmployeeLookupById(employeeId: string): Promise<TicketLookupEmployeeDto | null> {
		const models = sequelize.models as SequelizeModels
		const row = await models.Employee.findByPk(employeeId, {
			attributes: ['id', 'name', 'lastName', 'userName', 'email', 'employeeCode', 'unidadId', 'locationId'],
			include: [
				{ model: models.Unidad, as: 'unidad', attributes: ['id', 'name'], required: false },
				{ model: models.Location, as: 'location', attributes: ['id', 'name'], required: false }
			]
		})
		if (!row) return null
		return this.mapEmployeeLookupRow(row.get({ plain: true }))
	}

	async lookupEmployees(options: { search?: string; limit?: number }): Promise<TicketLookupEmployeeDto[]> {
		const models = sequelize.models as SequelizeModels
		const limit = Math.min(options.limit ?? 20, 30)
		const where: Record<string, unknown> = { isStillWorking: true }

		if (options.search?.trim()) {
			const trimmed = options.search.trim()
			const pattern = `%${trimmed}%`
			const orClauses: Record<string, unknown>[] = [
				{ name: { [Op.iLike]: pattern } },
				{ lastName: { [Op.iLike]: pattern } },
				{ userName: { [Op.iLike]: pattern } },
				{ email: { [Op.iLike]: pattern } }
			]
			if (/^\d+$/.test(trimmed)) {
				orClauses.push({ employeeCode: Number(trimmed) })
			}
			where[Op.or as unknown as string] = orClauses
		}

		const rows = await models.Employee.findAll({
			where,
			attributes: ['id', 'name', 'lastName', 'userName', 'email', 'employeeCode', 'unidadId', 'locationId'],
			include: [
				{ model: models.Unidad, as: 'unidad', attributes: ['id', 'name'], required: false },
				{ model: models.Location, as: 'location', attributes: ['id', 'name'], required: false }
			],
			limit,
			order: [
				['name', 'ASC'],
				['lastName', 'ASC']
			]
		})

		return rows.map(row => this.mapEmployeeLookupRow(row.get({ plain: true })))
	}

	async lookupDevices(options: {
		employeeId?: string | null
		locationId?: string | null
		search?: string
		exactMatchOnly?: boolean
		excludeEmployeeId?: string | null
		limit?: number
	}): Promise<TicketLookupDeviceDto[]> {
		const models = sequelize.models as SequelizeModels
		const limit = Math.min(options.limit ?? 25, 50)
		const whereConditions: WhereOptions[] = []

		if (options.employeeId) {
			whereConditions.push({ employeeId: options.employeeId })
		}
		if (options.locationId) {
			whereConditions.push({ locationId: options.locationId })
		}
		if (options.excludeEmployeeId) {
			whereConditions.push({
				[Op.or]: [{ employeeId: { [Op.is]: null } }, { employeeId: { [Op.ne]: options.excludeEmployeeId } }]
			})
		}
		if (options.search?.trim()) {
			const trimmed = options.search.trim()
			const pattern = options.exactMatchOnly ? trimmed : `%${trimmed}%`
			whereConditions.push({
				[Op.or]: [
					{ serial: { [Op.iLike]: pattern } },
					{ activo: { [Op.iLike]: pattern } },
					{ '$computer.computer_name$': { [Op.iLike]: pattern } }
				]
			})
		}

		const rows = await models.Device.findAll({
			where: whereConditions.length > 0 ? { [Op.and]: whereConditions } : {},
			attributes: ['id', 'serial', 'activo', 'categoryId', 'locationId', 'employeeId'],
			include: [
				{ model: models.Category, as: 'category', attributes: ['id', 'name'], required: false },
				{ model: models.Brand, as: 'brand', attributes: ['id', 'name'], required: false },
				{ model: models.Model, as: 'model', attributes: ['id', 'name'], required: false },
				{ model: models.Location, as: 'location', attributes: ['id', 'name'], required: false },
				{ model: models.DeviceComputer, as: 'computer', attributes: ['computerName'], required: false }
			],
			limit,
			order: [['serial', 'ASC']]
		})

		return rows.map(row => this.mapDeviceLookupRow(row.get({ plain: true })))
	}

	async lookupLocations(options: { search?: string; limit?: number }): Promise<TicketLookupLocationDto[]> {
		const models = sequelize.models as SequelizeModels
		const limit = Math.min(options.limit ?? 30, 50)
		const where: Record<string, unknown> = {}

		if (options.search?.trim()) {
			where.name = { [Op.iLike]: `%${options.search.trim()}%` }
		}

		const rows = await models.Location.findAll({
			where,
			attributes: ['id', 'name'],
			include: [
				{
					model: models.Site,
					as: 'site',
					attributes: ['id', 'name'],
					required: false,
					include: [
						{
							model: models.City,
							as: 'city',
							attributes: ['id', 'name'],
							required: false,
							include: [{ model: models.State, as: 'state', attributes: ['id', 'name'], required: false }]
						}
					]
				}
			],
			limit,
			order: [['name', 'ASC']]
		})

		return rows.map(row => {
			const plain = row.get({ plain: true }) as unknown as {
				id: string
				name: string
				site?: {
					name?: string | null
					city?: { name?: string | null; state?: { name?: string | null } | null } | null
				} | null
			}
			return {
				id: plain.id,
				name: plain.name,
				siteName: plain.site?.name ?? null,
				cityName: plain.site?.city?.name ?? null,
				stateName: plain.site?.city?.state?.name ?? null
			}
		})
	}

	private mapEmployeeLookupRow(raw: unknown): TicketLookupEmployeeDto {
		const plain = raw as {
			id: string
			name: string | null
			lastName: string | null
			userName: string
			email: string | null
			employeeCode: number | null
			unidadId: string | null
			locationId: string | null
			unidad?: { name?: string | null } | null
			location?: { name?: string | null } | null
		}
		return {
			id: plain.id,
			name: plain.name ?? null,
			lastName: plain.lastName ?? null,
			userName: plain.userName,
			email: plain.email ?? null,
			employeeCode: plain.employeeCode ?? null,
			unidadId: plain.unidadId ?? null,
			unidadName: plain.unidad?.name ?? null,
			locationId: plain.locationId ?? null,
			locationName: plain.location?.name ?? null
		}
	}

	private mapDeviceLookupRow(raw: unknown): TicketLookupDeviceDto {
		const plain = raw as {
			id: string
			serial: string | null
			activo: string | null
			categoryId: string
			locationId: string | null
			employeeId: string | null
			category?: { name?: string | null } | null
			brand?: { name?: string | null } | null
			model?: { name?: string | null } | null
			location?: { name?: string | null } | null
			computer?: { computerName?: string | null } | null
		}
		return {
			id: plain.id,
			serial: plain.serial ?? null,
			activo: plain.activo ?? null,
			categoryId: plain.categoryId,
			categoryName: plain.category?.name ?? null,
			brandName: plain.brand?.name ?? null,
			modelName: plain.model?.name ?? null,
			computerName: plain.computer?.computerName ?? null,
			locationId: plain.locationId ?? null,
			locationName: plain.location?.name ?? null,
			employeeId: plain.employeeId ?? null
		}
	}
}

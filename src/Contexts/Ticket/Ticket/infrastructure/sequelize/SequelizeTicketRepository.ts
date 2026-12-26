import { randomUUID } from 'node:crypto'
import { Op, type WhereOptions } from 'sequelize'
import { ApiError } from '../../../../Shared/domain/errors/ApiError'
import { OptimisticConcurrencyError } from '../../../../Shared/domain/errors/OptimisticConcurrencyError'
import httpStatus from '../../../../Shared/infrastructure/utils/http-status'
import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { TicketApprovalStatusEnum, TicketStatusEnum } from '../../../domain/TicketEnums'
import { TicketRepository, type CreateTicketWithRecordsParams } from '../../domain/TicketRepository'
import type {
	CreateTicketActivityInput,
	TicketActivityDto,
	TicketApprovalDto,
	TicketAttachmentDto,
	TicketChecklistItemDto,
	TicketCommentDto,
	TicketDetailDto,
	TicketDto,
	TicketListFilters,
	TicketListResult
} from '../../domain/Ticket.dto'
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
}

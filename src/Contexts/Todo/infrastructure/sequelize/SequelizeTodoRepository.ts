import { Op, type Transaction, type WhereOptions } from 'sequelize'
import { sequelize } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { SequelizeCriteriaConverter } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { GenericCacheInvalidator } from '../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import { TimeTolive } from '../../../Shared/domain/CacheRepository'
import { type CacheService } from '../../../Shared/domain/CacheService'
import { type CacheInvalidator } from '../../../Shared/domain/repository/CacheInvalidator'
import { type Criteria } from '../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../Shared/domain/ResponseType'
import { OptimisticConcurrencyError } from '../../../Shared/domain/errors/OptimisticConcurrencyError'
import { TaskModel } from './TaskSchema'
import { TodoBatchModel } from './TodoBatchSchema'
import { TodoChecklistItemModel } from './TodoChecklistItemSchema'
import { TodoCommentModel } from './TodoCommentSchema'
import { TodoEncryptionService } from '../../domain/service/TodoEncryptionService'
import { TaskStatusEnum } from '../../domain/valueObject/TaskStatus'
import { TaskVisibilityEnum } from '../../domain/valueObject/TaskVisibility'
import {
	type TodoBatchPrimitives,
	type TodoChecklistItemPrimitives,
	type TodoCommentPrimitives,
	type TodoCurrentUser,
	type TodoDto,
	type TodoPrimitives
} from '../../domain/entity/Todo.dto'
import { type TodoBatchWithStats, type TodoRepository } from '../../domain/repository/TodoRepository'

export class SequelizeTodoRepository extends SequelizeCriteriaConverter implements TodoRepository, CacheInvalidator {
	private readonly cacheKeyPrefix = 'todos'
	private readonly cache: CacheService
	private readonly cacheInvalidator: GenericCacheInvalidator
	private readonly encryption = new TodoEncryptionService()

	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKeyPrefix)
	}

	private encryptPayloadIfPrivate(payload: TodoPrimitives): TodoPrimitives {
		if (payload.visibility !== TaskVisibilityEnum.PRIVATE) {
			return { ...payload, isEncrypted: false }
		}
		return {
			...payload,
			title: this.encryption.encrypt(payload.title, payload.createdBy),
			description: this.encryption.encrypt(payload.description ?? '', payload.createdBy),
			isEncrypted: true
		}
	}

	private decryptTodoDto(dto: TodoDto, requesterUserId?: string): TodoDto {
		const isOwner = Boolean(requesterUserId && dto.createdBy === requesterUserId)
		const result = { ...dto }

		if (result.isEncrypted && isOwner && requesterUserId) {
			result.title = this.encryption.decrypt(result.title, requesterUserId)
			result.description = this.encryption.decrypt(result.description, requesterUserId)
		}

		if (Array.isArray(result.comments)) {
			result.comments = result.comments.map(comment => {
				if (comment.isEncrypted && isOwner && requesterUserId) {
					return {
						...comment,
						body: this.encryption.decrypt(comment.body, requesterUserId)
					}
				}
				return comment
			})
		}

		if (Array.isArray(result.subtasks)) {
			result.subtasks = result.subtasks
				.filter(sub => sub.visibility !== TaskVisibilityEnum.PRIVATE || sub.createdBy === requesterUserId)
				.map(sub => this.decryptTodoDto(sub, requesterUserId))
		}

		return result
	}

	private buildVisibilityWhere(currentUser: TodoCurrentUser): WhereOptions {
		const unidadScope =
			currentUser.accessibleUnidadIds && currentUser.accessibleUnidadIds.length > 0
				? currentUser.accessibleUnidadIds
				: currentUser.unidadId
					? [currentUser.unidadId]
					: []

		const ownPrivate: WhereOptions = {
			visibility: TaskVisibilityEnum.PRIVATE,
			createdBy: currentUser.userId
		}

		if (currentUser.isAdmin) {
			return {
				[Op.or]: [
					ownPrivate,
					{
						visibility: {
							[Op.ne]: TaskVisibilityEnum.PRIVATE
						}
					}
				]
			}
		}

		const nonPrivateConditions: WhereOptions[] = [
			{
				visibility: { [Op.ne]: TaskVisibilityEnum.PRIVATE },
				createdBy: currentUser.userId
			},
			{
				visibility: { [Op.ne]: TaskVisibilityEnum.PRIVATE },
				assignedTo: currentUser.userId
			}
		]

		if (unidadScope.length > 0) {
			nonPrivateConditions.push({
				visibility: TaskVisibilityEnum.TEAM,
				unidadId: { [Op.in]: unidadScope }
			})
			if (currentUser.canCreateTeam || currentUser.canAssign) {
				nonPrivateConditions.push({
					visibility: TaskVisibilityEnum.ASSIGNED,
					unidadId: { [Op.in]: unidadScope }
				})
			}
		}

		return {
			[Op.or]: [ownPrivate, ...nonPrivateConditions]
		}
	}

	async searchAll(criteria: Criteria, currentUser: TodoCurrentUser): Promise<ResponseDB<TodoDto>> {
		const options = this.convert(criteria)
		const criteriaWhere = (options.where ?? {}) as WhereOptions
		const visibilityWhere = this.buildVisibilityWhere(currentUser)

		options.where = {
			[Op.and]: [
				criteriaWhere,
				visibilityWhere,
				{
					status: {
						[Op.ne]: TaskStatusEnum.DELETED
					}
				}
			]
		}

		if (!options.order) {
			options.order = [['createdAt', 'DESC']]
		}

		options.include = [
			{
				association: 'creator',
				attributes: ['id'],
				include: [{ association: 'employee', attributes: ['id', 'name', 'lastName', 'userName', 'email'] }]
			},
			{
				association: 'assignedUser',
				attributes: ['id'],
				include: [{ association: 'employee', attributes: ['id', 'name', 'lastName', 'userName', 'email'] }]
			},
			{ association: 'unidad', attributes: ['id', 'name'] },
			{ association: 'device', attributes: ['id', 'serial', 'activo', 'categoryId'] },
			{ association: 'location', attributes: ['id', 'name'] },
			{ association: 'batch', attributes: ['id', 'name', 'sourceType', 'totalTasks'] },
			{
				association: 'checklistItems',
				separate: true,
				order: [['position', 'ASC']]
			}
		]

		const scopeKey = `${currentUser.userId}:${currentUser.isAdmin ? '1' : '0'}:${currentUser.unidadId ?? 'none'}`
		const cacheKey = `${this.cacheKeyPrefix}:lists:${scopeKey}:${criteria.hash()}`

		const res = await this.cache.getCachedData<ResponseDB<TodoDto>>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const { count, rows } = await TaskModel.findAndCountAll({
					...options,
					distinct: true
				})
				const data = rows.map(row =>
					this.decryptTodoDto(row.get({ plain: true }) as TodoDto, currentUser.userId)
				)
				return { total: count, data }
			}
		})

		return res
	}

	async findById(id: string, requesterUserId?: string): Promise<TodoDto | null> {
		const row = await TaskModel.findByPk(id, {
			include: [
				{
					association: 'creator',
					attributes: ['id'],
					include: [{ association: 'employee', attributes: ['id', 'name', 'lastName', 'userName', 'email'] }]
				},
				{
					association: 'assignedUser',
					attributes: ['id'],
					include: [{ association: 'employee', attributes: ['id', 'name', 'lastName', 'userName', 'email'] }]
				},
				{ association: 'unidad', attributes: ['id', 'name'] },
				{ association: 'device', attributes: ['id', 'serial', 'activo', 'categoryId'] },
				{ association: 'location', attributes: ['id', 'name'] },
				{ association: 'employee', attributes: ['id', 'name', 'lastName', 'userName'] },
				{ association: 'batch' },
				{
					association: 'checklistItems',
					separate: true,
					order: [['position', 'ASC']]
				},
				{
					association: 'comments',
					separate: true,
					order: [['createdAt', 'ASC']]
				},
				{
					association: 'subtasks',
					separate: true
				}
			]
		})
		if (!row) return null
		return this.decryptTodoDto(row.get({ plain: true }) as TodoDto, requesterUserId)
	}

	async save(payload: TodoPrimitives, transaction?: Transaction): Promise<void> {
		const toPersist = this.encryptPayloadIfPrivate(payload)
		const existing = await TaskModel.findByPk(payload.id, { paranoid: false, transaction })

		if (!existing) {
			await TaskModel.create({ ...toPersist, version: 0 }, { transaction })
		} else {
			const expectedVersion = payload.version ?? existing.version ?? 0
			const [affected] = await TaskModel.update(
				{
					title: toPersist.title,
					description: toPersist.description,
					parentId: toPersist.parentId,
					batchId: toPersist.batchId,
					status: toPersist.status,
					visibility: toPersist.visibility,
					priority: toPersist.priority,
					dueDate: toPersist.dueDate,
					unidadId: toPersist.unidadId,
					assignedTo: toPersist.assignedTo,
					deviceId: toPersist.deviceId,
					locationId: toPersist.locationId,
					employeeId: toPersist.employeeId,
					isEncrypted: toPersist.isEncrypted,
					version: expectedVersion + 1
				},
				{
					where: { id: payload.id, version: expectedVersion },
					transaction
				}
			)
			if (affected === 0) {
				throw new OptimisticConcurrencyError()
			}
		}

		await this.invalidate()
	}

	async saveMany(payloads: TodoPrimitives[], transaction?: Transaction): Promise<void> {
		if (payloads.length === 0) return
		const prepared = payloads.map(p => ({
			...this.encryptPayloadIfPrivate(p),
			version: 0
		}))
		await TaskModel.bulkCreate(prepared, { transaction })
		await this.invalidate()
	}

	async remove(id: string): Promise<void> {
		await TaskModel.destroy({ where: { id } })
		await this.invalidate()
	}

	async saveBatch(batch: TodoBatchPrimitives, transaction?: Transaction): Promise<void> {
		await TodoBatchModel.upsert(batch, { transaction })
		await this.invalidate()
	}

	async findBatchById(id: string): Promise<TodoBatchWithStats | null> {
		const row = await TodoBatchModel.findByPk(id)
		if (!row) return null
		const completedTasks = await TaskModel.count({
			where: { batchId: id, status: TaskStatusEnum.DONE }
		})
		return {
			...(row.get({ plain: true }) as TodoBatchPrimitives),
			completedTasks
		}
	}

	async findAllBatches(currentUser: TodoCurrentUser): Promise<TodoBatchWithStats[]> {
		const unidadScope =
			currentUser.accessibleUnidadIds && currentUser.accessibleUnidadIds.length > 0
				? currentUser.accessibleUnidadIds
				: currentUser.unidadId
					? [currentUser.unidadId]
					: []

		const where: WhereOptions = currentUser.isAdmin
			? {}
			: unidadScope.length > 0
				? {
						[Op.or]: [{ createdBy: currentUser.userId }, { unidadId: { [Op.in]: unidadScope } }]
					}
				: { createdBy: currentUser.userId }

		const rows = await TodoBatchModel.findAll({
			where,
			order: [['createdAt', 'DESC']]
		})

		const batchIds = rows.map(r => r.id)
		const completedRows =
			batchIds.length > 0
				? ((await TaskModel.findAll({
						attributes: ['batchId', [sequelize.fn('COUNT', sequelize.col('id')), 'cnt']],
						where: {
							batchId: { [Op.in]: batchIds },
							status: TaskStatusEnum.DONE
						},
						group: ['batchId'],
						raw: true
					})) as unknown as Array<{ batchId: string; cnt: string | number }>)
				: []

		const completedMap = new Map(completedRows.map(r => [r.batchId, Number(r.cnt)]))

		return rows.map(row => {
			const plain = row.get({ plain: true }) as TodoBatchPrimitives
			return {
				...plain,
				completedTasks: completedMap.get(plain.id) ?? 0
			}
		})
	}

	async addChecklistItem(item: TodoChecklistItemPrimitives, transaction?: Transaction): Promise<void> {
		await TodoChecklistItemModel.create(item, { transaction })
		await this.invalidate()
	}

	async addChecklistItemsBulk(items: TodoChecklistItemPrimitives[], transaction?: Transaction): Promise<void> {
		if (items.length === 0) return
		await TodoChecklistItemModel.bulkCreate(items, { transaction })
		await this.invalidate()
	}

	async findChecklistItemById(itemId: string): Promise<TodoChecklistItemPrimitives | null> {
		const row = await TodoChecklistItemModel.findByPk(itemId)
		return row ? (row.get({ plain: true }) as TodoChecklistItemPrimitives) : null
	}

	async updateChecklistItem(item: TodoChecklistItemPrimitives): Promise<void> {
		await TodoChecklistItemModel.update(
			{
				label: item.label,
				isCompleted: item.isCompleted,
				position: item.position,
				completedByUserId: item.completedByUserId,
				completedAt: item.completedAt
			},
			{ where: { id: item.id } }
		)
		await this.invalidate()
	}

	async removeChecklistItem(itemId: string): Promise<void> {
		await TodoChecklistItemModel.destroy({ where: { id: itemId } })
		await this.invalidate()
	}

	async addComment(comment: TodoCommentPrimitives, ownerUserId?: string): Promise<void> {
		const persisted =
			comment.isEncrypted && ownerUserId
				? { ...comment, body: this.encryption.encrypt(comment.body, ownerUserId) }
				: comment
		await TodoCommentModel.create(persisted)
		await this.invalidate()
	}

	async findCommentsByTodoId(todoId: string, ownerUserId?: string): Promise<TodoCommentPrimitives[]> {
		const rows = await TodoCommentModel.findAll({
			where: { todoId },
			order: [['createdAt', 'ASC']]
		})
		return rows.map(row => {
			const plain = row.get({ plain: true }) as TodoCommentPrimitives
			if (plain.isEncrypted && ownerUserId) {
				return {
					...plain,
					body: this.encryption.decrypt(plain.body, ownerUserId)
				}
			}
			return plain
		})
	}

	async findOpenTaskByDeviceAndUnidad({
		deviceId,
		unidadId,
		titlePrefix
	}: {
		deviceId: string
		unidadId: string
		titlePrefix?: string
	}): Promise<TodoPrimitives | null> {
		const row = await TaskModel.findOne({
			where: {
				deviceId,
				unidadId,
				visibility: TaskVisibilityEnum.TEAM,
				status: { [Op.in]: [TaskStatusEnum.PENDING, TaskStatusEnum.IN_PROGRESS] },
				...(titlePrefix ? { title: { [Op.startsWith]: titlePrefix } } : {})
			},
			order: [['createdAt', 'DESC']]
		})
		return row ? (row.get({ plain: true }) as TodoPrimitives) : null
	}

	async invalidate(params?: string | Record<string, string | number | null | undefined>): Promise<void> {
		await this.cacheInvalidator.invalidate(params)
	}
}

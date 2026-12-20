import { type Transaction, type WhereOptions } from 'sequelize'
import { SequelizeCriteriaConverter } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { GenericCacheInvalidator } from '../../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import { SoftwareAssignmentModel } from './SoftwareAssignmentSchema'
import {
	SoftwareAssignmentStatusEnum,
	type SoftwareAssignmentDto,
	type SoftwareAssignmentPrimitives
} from '../../domain/entity/SoftwareAssignment.dto'
import { type SoftwareAssignmentRepository } from '../../domain/repository/SoftwareAssignmentRepository'
import { type CacheService } from '../../../../Shared/domain/CacheService'
import { type CacheInvalidator } from '../../../../Shared/domain/repository/CacheInvalidator'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'

export class SequelizeSoftwareAssignmentRepository
	extends SequelizeCriteriaConverter
	implements SoftwareAssignmentRepository, CacheInvalidator
{
	private readonly cacheKeyPrefix = 'softwareAssignments'
	private readonly cache: CacheService
	private readonly cacheInvalidator: GenericCacheInvalidator

	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKeyPrefix)
	}

	async searchAll(criteria: Criteria): Promise<ResponseDB<SoftwareAssignmentDto>> {
		const sequelizeOptions = this.convert(criteria)
		sequelizeOptions.include = [
			{
				association: 'software',
				attributes: ['id', 'name', 'publisher', 'softwareType', 'approvalStatus']
			},
			{
				association: 'license',
				attributes: ['id', 'contractCode', 'status', 'expirationDate']
			},
			{
				association: 'device',
				attributes: ['id', 'serial', 'activo', 'categoryId', 'statusId']
			},
			{
				association: 'employee',
				attributes: ['id', 'userName', 'name', 'lastName']
			}
		]

		const cacheKey = `${this.cacheKeyPrefix}:lists:${criteria.hash()}`
		return this.cache.getCachedData<ResponseDB<SoftwareAssignmentDto>>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const { count, rows } = await SoftwareAssignmentModel.findAndCountAll(sequelizeOptions)
				return {
					total: count,
					data: rows.map(row => row.get({ plain: true })) as SoftwareAssignmentDto[]
				}
			}
		})
	}

	async findById(id: string): Promise<SoftwareAssignmentDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:id:${id}`
		return this.cache.getCachedData<SoftwareAssignmentDto | null>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const instance = await SoftwareAssignmentModel.findByPk(id, {
					include: [
						{ association: 'software', attributes: ['id', 'name', 'publisher', 'approvalStatus'] },
						{ association: 'license', attributes: ['id', 'contractCode', 'status', 'expirationDate'] },
						{ association: 'device', attributes: ['id', 'serial', 'activo', 'categoryId', 'statusId'] },
						{ association: 'employee', attributes: ['id', 'userName', 'name', 'lastName'] }
					]
				})
				return instance ? (instance.get({ plain: true }) as SoftwareAssignmentDto) : null
			}
		})
	}

	async findActiveDuplicate({
		softwareId,
		deviceId,
		employeeId,
		transaction
	}: {
		softwareId: string
		deviceId: string | null
		employeeId: string | null
		transaction?: Transaction
	}): Promise<SoftwareAssignmentDto | null> {
		const where: WhereOptions = {
			softwareId,
			status: SoftwareAssignmentStatusEnum.ACTIVE
		}
		if (deviceId) {
			where.deviceId = deviceId
		} else if (employeeId) {
			where.employeeId = employeeId
		}

		const existing = await SoftwareAssignmentModel.findOne({ where, transaction })
		return existing ? (existing.get({ plain: true }) as SoftwareAssignmentDto) : null
	}

	async save(payload: SoftwareAssignmentPrimitives, transaction?: Transaction): Promise<void> {
		await SoftwareAssignmentModel.upsert(payload, { transaction })
		await this.invalidate({ id: payload.id, key: payload.id })
	}

	async invalidate(params?: string | Record<string, string | number | null | undefined>): Promise<void> {
		await this.cacheInvalidator.invalidate(params)
	}
}

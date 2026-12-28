import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { SequelizeCriteriaConverter } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { GenericCacheInvalidator } from '../../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { OptimisticConcurrencyError } from '../../../../Shared/domain/errors/OptimisticConcurrencyError'
import { KnownErrorModel } from './KnownErrorSchema'
import { type KnownErrorDto, type KnownErrorPrimitives } from '../../domain/entity/KnownError.dto'
import { type KnownErrorRepository } from '../../domain/repository/KnownErrorRepository'
import { type CacheService } from '../../../../Shared/domain/CacheService'
import { type CacheInvalidator } from '../../../../Shared/domain/repository/CacheInvalidator'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'

const KNOWN_ERROR_LIST_INCLUDES = [
	{
		association: 'reportedBy',
		attributes: ['id', 'employeeId', 'roleId', 'status'],
		include: [{ association: 'employee', attributes: ['id', 'name', 'lastName', 'email', 'userName'] }]
	},
	{
		association: 'categories',
		attributes: ['id', 'name'],
		through: { attributes: [] }
	},
	{
		association: 'models',
		attributes: ['id', 'name'],
		through: { attributes: [] }
	},
	{
		association: 'softwares',
		attributes: ['id', 'name'],
		through: { attributes: [] }
	},
	{
		association: 'operatingSystemFamilies',
		attributes: ['id', 'name'],
		through: { attributes: [] }
	}
]

const KNOWN_ERROR_DETAIL_INCLUDES = [
	...KNOWN_ERROR_LIST_INCLUDES,
	{
		association: 'verifiedBy',
		attributes: ['id', 'employeeId', 'roleId', 'status'],
		include: [{ association: 'employee', attributes: ['id', 'name', 'lastName', 'email', 'userName'] }]
	}
]

export class SequelizeKnownErrorRepository
	extends SequelizeCriteriaConverter
	implements KnownErrorRepository, CacheInvalidator
{
	private readonly cacheKeyPrefix = 'knownErrors'
	private readonly cache: CacheService
	private readonly cacheInvalidator: GenericCacheInvalidator

	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKeyPrefix)
	}

	async searchAll(criteria: Criteria): Promise<ResponseDB<KnownErrorDto>> {
		const sequelizeOptions = this.convert(criteria)
		sequelizeOptions.include = KNOWN_ERROR_LIST_INCLUDES
		const cacheKey = `${this.cacheKeyPrefix}:lists:${criteria.hash()}`
		return this.cache.getCachedData<ResponseDB<KnownErrorDto>>({
			cacheKey,
			ttl: TimeTolive.MEDIUM,
			fetchFunction: async () => {
				const { count, rows } = await KnownErrorModel.findAndCountAll({
					...sequelizeOptions,
					distinct: true
				})
				return {
					total: count,
					data: rows.map(row => row.get({ plain: true })) as KnownErrorDto[]
				}
			}
		})
	}

	async findById(id: string): Promise<KnownErrorDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:id:${id}`
		return this.cache.getCachedData<KnownErrorDto | null>({
			cacheKey,
			ttl: TimeTolive.MEDIUM,
			fetchFunction: async () => {
				const instance = await KnownErrorModel.findByPk(id, {
					include: KNOWN_ERROR_DETAIL_INCLUDES
				})
				return instance ? (instance.get({ plain: true }) as KnownErrorDto) : null
			}
		})
	}

	async findByCode(code: string): Promise<KnownErrorDto | null> {
		const normalized = code.trim().toUpperCase()
		const cacheKey = `${this.cacheKeyPrefix}:code:${normalized}`
		return this.cache.getCachedData<KnownErrorDto | null>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const instance = await KnownErrorModel.findOne({
					where: { code: normalized },
					include: KNOWN_ERROR_DETAIL_INCLUDES
				})
				return instance ? (instance.get({ plain: true }) as KnownErrorDto) : null
			}
		})
	}

	async save(payload: KnownErrorPrimitives): Promise<void> {
		const transaction = await sequelize.transaction()
		try {
			const { categoryIds, modelIds, softwareIds, operatingSystemFamilyIds, ...restPayload } = payload
			const existing = await KnownErrorModel.findByPk(payload.id, { transaction })

			const target = !existing
				? await KnownErrorModel.create({ ...restPayload, version: 0 }, { transaction })
				: existing

			if (existing) {
				const expectedVersion = payload.version ?? existing.version ?? 0
				const [affected] = await KnownErrorModel.update(
					{ ...restPayload, version: expectedVersion + 1 },
					{ where: { id: payload.id, version: expectedVersion }, transaction }
				)
				if (affected === 0) {
					throw new OptimisticConcurrencyError()
				}
			}

			if (categoryIds !== undefined) {
				await target.setCategories(categoryIds, { transaction })
			}
			if (modelIds !== undefined) {
				await target.setModels(modelIds, { transaction })
			}
			if (softwareIds !== undefined) {
				await target.setSoftwares(softwareIds, { transaction })
			}
			if (operatingSystemFamilyIds !== undefined) {
				await target.setOperatingSystemFamilies(operatingSystemFamilyIds, { transaction })
			}

			await transaction.commit()
			await this.invalidate({ id: payload.id, key: payload.id, code: payload.code })
		} catch (error) {
			await transaction.rollback()
			if (error instanceof OptimisticConcurrencyError) {
				throw error
			}
			throw new InvalidArgumentError(
				`Error al guardar el error conocido: ${error instanceof Error ? error.message : String(error)}`
			)
		}
	}

	async remove(id: string): Promise<void> {
		await KnownErrorModel.destroy({ where: { id } })
		await this.invalidate({ id, key: id })
	}

	async invalidate(params?: string | Record<string, string | number | null | undefined>): Promise<void> {
		await this.cacheInvalidator.invalidate(params)
		if (params && typeof params !== 'string') {
			if (params.code) {
				await this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:code:${params.code}` })
			}
			if (params.oldCode) {
				await this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:code:${params.oldCode}` })
			}
		}
	}
}

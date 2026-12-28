import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { SequelizeCriteriaConverter } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { GenericCacheInvalidator } from '../../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { OptimisticConcurrencyError } from '../../../../Shared/domain/errors/OptimisticConcurrencyError'
import { ManualModel } from './ManualSchema'
import { type ManualDto, type ManualPrimitives } from '../../domain/entity/Manual.dto'
import { type ManualRepository } from '../../domain/repository/ManualRepository'
import { type CacheService } from '../../../../Shared/domain/CacheService'
import { type CacheInvalidator } from '../../../../Shared/domain/repository/CacheInvalidator'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'

const MANUAL_LIST_INCLUDES = [
	{
		association: 'author',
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

const MANUAL_DETAIL_INCLUDES = [
	...MANUAL_LIST_INCLUDES,
	{
		association: 'updatedBy',
		attributes: ['id', 'employeeId', 'roleId', 'status'],
		include: [{ association: 'employee', attributes: ['id', 'name', 'lastName', 'email', 'userName'] }]
	}
]

export class SequelizeManualRepository
	extends SequelizeCriteriaConverter
	implements ManualRepository, CacheInvalidator
{
	private readonly cacheKeyPrefix = 'manuals'
	private readonly cache: CacheService
	private readonly cacheInvalidator: GenericCacheInvalidator

	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKeyPrefix)
	}

	async searchAll(criteria: Criteria): Promise<ResponseDB<ManualDto>> {
		const sequelizeOptions = this.convert(criteria)
		sequelizeOptions.include = MANUAL_LIST_INCLUDES
		const cacheKey = `${this.cacheKeyPrefix}:lists:${criteria.hash()}`
		return this.cache.getCachedData<ResponseDB<ManualDto>>({
			cacheKey,
			ttl: TimeTolive.MEDIUM,
			fetchFunction: async () => {
				const { count, rows } = await ManualModel.findAndCountAll({
					...sequelizeOptions,
					distinct: true
				})
				return {
					total: count,
					data: rows.map(row => row.get({ plain: true })) as ManualDto[]
				}
			}
		})
	}

	async findById(id: string): Promise<ManualDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:id:${id}`
		return this.cache.getCachedData<ManualDto | null>({
			cacheKey,
			ttl: TimeTolive.MEDIUM,
			fetchFunction: async () => {
				const instance = await ManualModel.findByPk(id, {
					include: MANUAL_DETAIL_INCLUDES
				})
				return instance ? (instance.get({ plain: true }) as ManualDto) : null
			}
		})
	}

	async findBySlug(slug: string): Promise<ManualDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:slug:${slug}`
		return this.cache.getCachedData<ManualDto | null>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const instance = await ManualModel.findOne({
					where: { slug },
					include: MANUAL_DETAIL_INCLUDES
				})
				return instance ? (instance.get({ plain: true }) as ManualDto) : null
			}
		})
	}

	async save(payload: ManualPrimitives): Promise<void> {
		const transaction = await sequelize.transaction()
		try {
			const { categoryIds, modelIds, softwareIds, operatingSystemFamilyIds, ...restPayload } = payload
			const existing = await ManualModel.findByPk(payload.id, { transaction })

			const target = !existing
				? await ManualModel.create({ ...restPayload, version: 0 }, { transaction })
				: existing

			if (existing) {
				const expectedVersion = payload.version ?? existing.version ?? 0
				const [affected] = await ManualModel.update(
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
			await this.invalidate({ id: payload.id, key: payload.id, slug: payload.slug })
		} catch (error) {
			await transaction.rollback()
			if (error instanceof OptimisticConcurrencyError) {
				throw error
			}
			throw new InvalidArgumentError(
				`Error al guardar el manual: ${error instanceof Error ? error.message : String(error)}`
			)
		}
	}

	async remove(id: string): Promise<void> {
		await ManualModel.destroy({ where: { id } })
		await this.invalidate({ id, key: id })
	}

	async invalidate(params?: string | Record<string, string | number | null | undefined>): Promise<void> {
		await this.cacheInvalidator.invalidate(params)
		if (params && typeof params !== 'string') {
			if (params.slug) {
				await this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:slug:${params.slug}` })
			}
			if (params.oldSlug) {
				await this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:slug:${params.oldSlug}` })
			}
		}
	}
}

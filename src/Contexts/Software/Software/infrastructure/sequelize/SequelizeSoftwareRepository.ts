import { Op } from 'sequelize'
import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { SequelizeCriteriaConverter } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { GenericCacheInvalidator } from '../../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { OptimisticConcurrencyError } from '../../../../Shared/domain/errors/OptimisticConcurrencyError'
import { SoftwareModel } from './SoftwareSchema'
import { type SoftwareDto, type SoftwarePrimitives } from '../../domain/entity/Software.dto'
import { type SoftwareRepository } from '../../domain/repository/SoftwareRepository'
import { type CacheService } from '../../../../Shared/domain/CacheService'
import { type CacheInvalidator } from '../../../../Shared/domain/repository/CacheInvalidator'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'

export class SequelizeSoftwareRepository
	extends SequelizeCriteriaConverter
	implements SoftwareRepository, CacheInvalidator
{
	private readonly cacheKeyPrefix = 'software'
	private readonly cache: CacheService
	private readonly cacheInvalidator: GenericCacheInvalidator

	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKeyPrefix)
	}

	async searchAll(criteria: Criteria): Promise<ResponseDB<SoftwareDto>> {
		const sequelizeOptions = this.convert(criteria)
		sequelizeOptions.include = [
			{
				association: 'compatibleOsFamilies',
				attributes: ['id', 'name'],
				through: { attributes: [] }
			}
		]
		const cacheKey = `${this.cacheKeyPrefix}:lists:${criteria.hash()}`
		return this.cache.getCachedData<ResponseDB<SoftwareDto>>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const { count, rows } = await SoftwareModel.findAndCountAll({
					...sequelizeOptions,
					distinct: true
				})
				return {
					total: count,
					data: rows.map(row => row.get({ plain: true })) as SoftwareDto[]
				}
			}
		})
	}

	async findById(id: string): Promise<SoftwareDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:id:${id}`
		return this.cache.getCachedData<SoftwareDto | null>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const instance = await SoftwareModel.findByPk(id, {
					include: [
						{
							association: 'compatibleOsFamilies',
							attributes: ['id', 'name'],
							through: { attributes: [] }
						}
					]
				})
				return instance ? (instance.get({ plain: true }) as SoftwareDto) : null
			}
		})
	}

	async findByName(name: string): Promise<SoftwareDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:name:${name}`
		return this.cache.getCachedData<SoftwareDto | null>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const instance = await SoftwareModel.findOne({
					where: { name: { [Op.iLike]: name } }
				})
				return instance ? (instance.get({ plain: true }) as SoftwareDto) : null
			}
		})
	}

	async findByIds(ids: string[]): Promise<SoftwareDto[]> {
		const sortedIds = [...new Set(ids)].sort()
		if (sortedIds.length === 0) return []
		const cacheKey = `${this.cacheKeyPrefix}:ids:${sortedIds.join(',')}`
		return this.cache.getCachedData<SoftwareDto[]>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const rows = await SoftwareModel.findAll({
					where: { id: { [Op.in]: sortedIds } }
				})
				return rows.map(row => row.get({ plain: true })) as SoftwareDto[]
			}
		})
	}

	async hasActiveReferences(id: string): Promise<boolean> {
		const licenseCount = sequelize.models.SoftwareLicense
			? await sequelize.models.SoftwareLicense.count({ where: { softwareId: id } })
			: 0
		if (licenseCount > 0) return true

		const assignmentCount = sequelize.models.SoftwareAssignment
			? await sequelize.models.SoftwareAssignment.count({ where: { softwareId: id } })
			: 0
		if (assignmentCount > 0) return true

		const profileItemCount = sequelize.models.SoftwareProfileItem
			? await sequelize.models.SoftwareProfileItem.count({ where: { softwareId: id } })
			: 0
		return profileItemCount > 0
	}

	async save(payload: SoftwarePrimitives): Promise<void> {
		const transaction = await sequelize.transaction()
		try {
			const { compatibleOsFamilies, ...restPayload } = payload
			const existing = await SoftwareModel.findByPk(payload.id, { transaction })

			if (!existing) {
				const created = await SoftwareModel.create({ ...restPayload, version: 0 }, { transaction })
				if (compatibleOsFamilies !== undefined) {
					await created.setCompatibleOsFamilies(compatibleOsFamilies, { transaction })
				}
			} else {
				const expectedVersion = payload.version ?? existing.version ?? 0
				const [affected] = await SoftwareModel.update(
					{ ...restPayload, version: expectedVersion + 1 },
					{ where: { id: payload.id, version: expectedVersion }, transaction }
				)
				if (affected === 0) {
					throw new OptimisticConcurrencyError()
				}
				if (compatibleOsFamilies !== undefined) {
					await existing.setCompatibleOsFamilies(compatibleOsFamilies, { transaction })
				}
			}

			await transaction.commit()
			await this.invalidate({
				id: payload.id,
				key: payload.id,
				name: payload.name,
				oldName: existing && existing.name !== payload.name ? existing.name : undefined
			})
		} catch (error) {
			await transaction.rollback()
			if (error instanceof OptimisticConcurrencyError) {
				throw error
			}
			throw new InvalidArgumentError(
				`Error al guardar el software: ${error instanceof Error ? error.message : String(error)}`
			)
		}
	}

	async remove(id: string): Promise<void> {
		await SoftwareModel.destroy({ where: { id } })
		await this.invalidate({ id, key: id })
	}

	async invalidate(params?: string | Record<string, string | number | null | undefined>): Promise<void> {
		await this.cacheInvalidator.invalidate(params)
		if (params && typeof params !== 'string' && params.oldName) {
			await this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:name:${params.oldName}` })
		}
	}
}

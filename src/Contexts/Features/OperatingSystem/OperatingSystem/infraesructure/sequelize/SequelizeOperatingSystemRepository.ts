import { Op, QueryTypes } from 'sequelize'
import { OperatingSystemModel } from './OperatingSystemSchema'
import { sequelize } from '../../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { SequelizeCriteriaConverter } from '../../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { TimeTolive } from '../../../../../Shared/domain/CacheRepository'
import { GenericCacheInvalidator } from '../../../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import type { Primitives } from '../../../../../Shared/domain/value-object/Primitives'
import type { OperatingSystemDto, OperatingSystemPrimitives } from '../../domain/entity/OperatingSystem.dto'
import type { OperatingSystemId } from '../../domain/valueObject/OperatingSystemId'
import type { OperatingSystemRepository } from '../../domain/repository/OperatingSystemRepository'
import type { CacheService } from '../../../../../Shared/domain/CacheService'
import type { CacheInvalidator } from '../../../../../Shared/domain/repository/CacheInvalidator'
import type { ResponseDB } from '../../../../../Shared/domain/ResponseType'
import type { Criteria } from '../../../../../Shared/domain/criteria/Criteria'

/**
 * @description Sequelize implementation of the OperatingSystemRepository.
 */
export class SequelizeOperatingSystemRepository
	extends SequelizeCriteriaConverter
	implements OperatingSystemRepository, CacheInvalidator
{
	private readonly cacheKeyPrefix = 'operatingSystem'
	private readonly cache: CacheService
	private readonly cacheInvalidator: GenericCacheInvalidator

	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKeyPrefix)
	}

	async searchAll(criteria: Criteria): Promise<ResponseDB<OperatingSystemDto>> {
		const sequelizeOptions = this.convert(criteria)
		sequelizeOptions.include = ['family']
		const cacheKey = `${this.cacheKeyPrefix}:lists:${criteria.hash()}`

		return this.cache.getCachedData<ResponseDB<OperatingSystemDto>>({
			cacheKey,
			ttl: TimeTolive.VERY_LONG,
			fetchFunction: async () => {
				const { count, rows } = await OperatingSystemModel.findAndCountAll(sequelizeOptions)
				return {
					total: count,
					data: rows.map(row => row.get({ plain: true }))
				} as ResponseDB<OperatingSystemDto>
			}
		})
	}

	async findById(id: Primitives<OperatingSystemId>): Promise<OperatingSystemDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:id:${id}`

		return this.cache.getCachedData<OperatingSystemDto | null>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const operatingSystem = await OperatingSystemModel.findByPk(id, {
					include: ['family']
				})
				return operatingSystem ? (operatingSystem.get({ plain: true }) as OperatingSystemDto) : null
			}
		})
	}

	async findByIds(ids: string[]): Promise<OperatingSystemDto[]> {
		const sortedIds = [...new Set(ids)].sort() // Deduplicate and sort for a consistent cache key
		const cacheKey = `${this.cacheKeyPrefix}:ids:${sortedIds.join(',')}`

		return this.cache.getCachedData<OperatingSystemDto[]>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const operatingSystems = await OperatingSystemModel.findAll({
					where: { id: { [Op.in]: sortedIds } }
				})
				return operatingSystems.map(operatingSystem =>
					operatingSystem.get({ plain: true })
				) as OperatingSystemDto[]
			}
		})
	}

	async findByName(name: string): Promise<OperatingSystemDto | null> {
		const operatingSystem = await OperatingSystemModel.findOne({
			where: { name: { [Op.iLike]: name } }
		})
		return operatingSystem ? (operatingSystem.get({ plain: true }) as OperatingSystemDto) : null
	}

	async findByVersion(version: string): Promise<OperatingSystemDto | null> {
		const operatingSystem = await OperatingSystemModel.findOne({
			where: { version: { [Op.iLike]: version } }
		})
		return operatingSystem ? (operatingSystem.get({ plain: true }) as OperatingSystemDto) : null
	}

	async findByBuildNumber(buildNumber: string): Promise<OperatingSystemDto | null> {
		const operatingSystem = await OperatingSystemModel.findOne({
			where: { buildNumber: { [Op.iLike]: buildNumber } }
		})
		return operatingSystem ? (operatingSystem.get({ plain: true }) as OperatingSystemDto) : null
	}

	async getNextId(): Promise<Primitives<OperatingSystemId>> {
		const rows = await sequelize.query<{ next_id: string }>(
			"SELECT nextval('operating_system_versions_id_seq')::text AS next_id",
			{ type: QueryTypes.SELECT }
		)
		const nextId = rows[0]?.next_id
		if (!nextId) {
			throw new Error('No se pudo obtener el siguiente ID de operating_system_versions_id_seq.')
		}
		return nextId
	}

	async hasActiveReferences(id: Primitives<OperatingSystemId>): Promise<boolean> {
		const computerCount = sequelize.models.DeviceComputer
			? await sequelize.models.DeviceComputer.count({ where: { operatingSystemId: id } })
			: 0
		if (computerCount > 0) return true

		const migrationRuleCount = sequelize.models.MigrationRule
			? await sequelize.models.MigrationRule.count({
					include: [
						{
							association: 'approvedOperatingSystems',
							where: { id },
							required: true
						}
					]
				})
			: 0
		return migrationRuleCount > 0
	}

	async save(payload: OperatingSystemPrimitives): Promise<void> {
		await OperatingSystemModel.upsert(payload)
		await this.invalidate({ id: payload.id, key: payload.id, name: payload.name })
	}

	async remove(id: Primitives<OperatingSystemId>): Promise<void> {
		await OperatingSystemModel.destroy({ where: { id } })
		await this.invalidate({ id, key: id })
	}

	async invalidate(
		params?: Primitives<OperatingSystemId> | Record<string, string | null | undefined>
	): Promise<void> {
		await this.cacheInvalidator.invalidate(params)
	}
}

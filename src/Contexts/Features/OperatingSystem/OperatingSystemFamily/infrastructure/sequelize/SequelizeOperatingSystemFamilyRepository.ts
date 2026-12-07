import { Op } from 'sequelize'
import { OperatingSystemFamilyModel } from './OperatingSystemFamilySchema'
import { SequelizeCriteriaConverter } from '../../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { TimeTolive } from '../../../../../Shared/domain/CacheRepository'
import type { Primitives } from '../../../../../Shared/domain/value-object/Primitives'
import type { OperatingSystemFamilyDto } from '../../domain/entity/OperatingSystemFamily.dto'
import type { OperatingSystemFamilyId } from '../../domain/valueObject/OperatingSystemFamilyId'
import type { OperatingSystemFamilyRepository } from '../../domain/repository/OperatingSystemFamilyRepository'
import type { CacheService } from '../../../../../Shared/domain/CacheService'
import type { ResponseDB } from '../../../../../Shared/domain/ResponseType'
import type { Criteria } from '../../../../../Shared/domain/criteria/Criteria'
import { OperatingSystemModel } from '../../../OperatingSystem/infraesructure/sequelize/OperatingSystemSchema'

/**
 * @description Sequelize implementation of the OperatingSystemFamilyRepository.
 */
export class SequelizeOperatingSystemFamilyRepository
	extends SequelizeCriteriaConverter
	implements OperatingSystemFamilyRepository
{
	private readonly cacheKeyPrefix = 'operatingSystemFamily'
	private readonly cache: CacheService

	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
	}

	async searchAll(criteria: Criteria): Promise<ResponseDB<OperatingSystemFamilyDto>> {
		const sequelizeOptions = this.convert(criteria)
		sequelizeOptions.include = [
			{
				association: 'versions',
				attributes: ['id', 'name', 'version', 'buildNumber', 'operatingSystemFamilyId']
			}
		]
		sequelizeOptions.order = [
			['name', 'ASC'],
			[
				{
					model: OperatingSystemModel,
					as: 'versions'
				},
				'version',
				'ASC'
			]
		]
		const cacheKey = `${this.cacheKeyPrefix}:${criteria.hash()}`

		return this.cache.getCachedData<ResponseDB<OperatingSystemFamilyDto>>({
			cacheKey,
			ttl: TimeTolive.VERY_LONG,
			fetchFunction: async () => {
				const { count, rows } = await OperatingSystemFamilyModel.findAndCountAll(sequelizeOptions)
				return {
					total: count,
					data: rows.map(row => row.get({ plain: true }))
				} as ResponseDB<OperatingSystemFamilyDto>
			}
		})
	}

	async findById(id: Primitives<OperatingSystemFamilyId>): Promise<OperatingSystemFamilyDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:id:${id}`

		return this.cache.getCachedData<OperatingSystemFamilyDto | null>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const operatingSystemFamily = await OperatingSystemFamilyModel.findByPk(id, {
					include: ['versions'],
					order: [
						['name', 'ASC'],
						['versions', 'ASC']
					]
				})
				return operatingSystemFamily
					? (operatingSystemFamily.get({ plain: true }) as OperatingSystemFamilyDto)
					: null
			}
		})
	}

	/**
	 * @method findByIds
	 * @description Retrieves multiple operatingSystemFamily by their unique identifiers in a single query.
	 * This method is optimized for bulk lookups and does not use caching.
	 * This method is optimized for bulk lookups and includes caching.
	 * @param {string[]} ids An array of OperatingSystemFamily IDs to find.
	 * @returns {Promise<OperatingSystemFamilyDto[]>} A promise resolving to an array of found OperatingSystemFamily DTOs.
	 */
	async findByIds(ids: string[]): Promise<OperatingSystemFamilyDto[]> {
		const sortedIds = [...new Set(ids)].sort() // Deduplicate and sort for a consistent cache key
		const cacheKey = `${this.cacheKeyPrefix}:ids:${sortedIds.join(',')}`

		return this.cache.getCachedData<OperatingSystemFamilyDto[]>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const operatingSystemFamilys = await OperatingSystemFamilyModel.findAll({
					where: { id: { [Op.in]: sortedIds } }
				})
				return operatingSystemFamilys.map(operatingSystemFamily =>
					operatingSystemFamily.get({ plain: true })
				) as OperatingSystemFamilyDto[]
			}
		})
	}
}

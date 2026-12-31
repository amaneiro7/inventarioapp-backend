import { Op, type FindOptions } from 'sequelize'
import { SequelizeCriteriaConverter } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { LocationAssociation } from './LocationAssociation'
import { LocationModel } from './LocationSchema'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { GenericCacheInvalidator } from '../../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { OptimisticConcurrencyError } from '../../../../Shared/domain/errors/OptimisticConcurrencyError'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type CacheService } from '../../../../Shared/domain/CacheService'
import { type Primitives } from '../../../../Shared/domain/value-object/Primitives'
import { type LocationId } from '../../domain/valueObject/LocationId'
import { type LocationRepository } from '../../domain/repository/LocationRepository'
import { type LocationName } from '../../domain/valueObject/LocationName'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'
import { type LocationDto, type LocationPrimitives } from '../../domain/entity/Location.dto'
import { type CacheInvalidator } from '../../../../Shared/domain/repository/CacheInvalidator'

/**
 * @class SequelizeLocationRepository
 * @extends SequelizeCriteriaConverter
 * @implements {LocationRepository}
 * @description Concrete implementation of the LocationRepository using Sequelize.
 * Handles data persistence for Location entities, including caching mechanisms.
 */
export class SequelizeLocationRepository
	extends SequelizeCriteriaConverter
	implements LocationRepository, CacheInvalidator
{
	private readonly cacheKey: string = 'locations'
	private readonly cache: CacheService
	private readonly cacheInvalidator: GenericCacheInvalidator
	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKey)
	}

	/**
	 * @method searchAll
	 * @description Retrieves a paginated list of Location entities based on the provided criteria.
	 * Utilizes caching to improve performance for repeated queries.
	 * @param {Criteria} criteria - The criteria for filtering, sorting, and pagination.
	 * @returns {Promise<ResponseDB<LocationDto>>} A promise that resolves to a paginated response containing Location DTOs.
	 */
	async searchAll(criteria: Criteria): Promise<ResponseDB<LocationDto>> {
		const options = this.convert(criteria)
		const opt = LocationAssociation.convertFilter(criteria, options)

		return await this.cache.getCachedData<ResponseDB<LocationDto>>({
			cacheKey: `${this.cacheKey}:lists:all:${criteria.hash()}`,
			criteria,
			ttl: TimeTolive.VERY_LONG,
			fetchFunction: async () => {
				return await this.findLocationsWithIspLinks(opt)
			}
		})
	}

	/**
	 * @method matching
	 * @description Retrieves a paginated list of Location entities that match specific criteria,
	 * often used for more complex filtering logic defined in LocationAssociation.
	 * Utilizes caching for improved performance.
	 * @param {Criteria} criteria - The criteria for filtering, sorting, and pagination.
	 * @returns {Promise<ResponseDB<LocationDto>>} A promise that resolves to a paginated response containing Location DTOs.
	 */
	async matching(criteria: Criteria): Promise<ResponseDB<LocationDto>> {
		const options = this.convert(criteria)
		const opt = LocationAssociation.convertFilter(criteria, options)
		return await this.cache.getCachedData<ResponseDB<LocationDto>>({
			cacheKey: `${this.cacheKey}:lists:matching:${criteria.hash()}`,
			criteria,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				return await this.findLocationsWithIspLinks(opt)
			}
		})
	}

	private async findLocationsWithIspLinks(opt: FindOptions): Promise<ResponseDB<LocationDto>> {
		const { rows, count } = await LocationModel.findAndCountAll({ ...opt, distinct: true })
		const locations = rows.map(row => row.get({ plain: true }) as LocationDto)

		if (locations.length === 0) {
			return {
				data: [],
				total: count
			} as ResponseDB<LocationDto>
		}

		const locationsWithLinks = await LocationModel.findAll({
			where: { id: { [Op.in]: locations.map(loc => loc.id) } },
			attributes: ['id'],
			include: [
				{
					association: 'ispLinks',
					attributes: ['id', 'name'],
					through: { attributes: [] }
				}
			]
		})

		const ispLinksByLocationId = new Map<string, LocationDto['ispLinks']>()
		for (const row of locationsWithLinks) {
			const plain = row.get({ plain: true }) as unknown as Pick<LocationDto, 'id' | 'ispLinks'>
			ispLinksByLocationId.set(plain.id, plain.ispLinks ?? [])
		}

		return {
			data: locations.map(loc => ({
				...loc,
				ispLinks: ispLinksByLocationId.get(loc.id) ?? []
			})),
			total: count
		} as ResponseDB<LocationDto>
	}

	/**
	 * @method findById
	 * @description Retrieves a single Location entity by its unique identifier.
	 * Includes associated type of site, site, city, state, and region data.
	 * Utilizes caching for direct ID lookups.
	 * @param {Primitives<LocationId>} id - The ID of the Location to search for.
	 * @returns {Promise<LocationDto | null>} A promise that resolves to the Location DTO if found, or null otherwise.
	 */
	async findById(id: Primitives<LocationId>): Promise<LocationDto | null> {
		return await this.cache.getCachedData<LocationDto | null>({
			cacheKey: `${this.cacheKey}:id:${id}`,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const location = await LocationModel.findByPk(id, {
					include: [
						'typeOfSite',
						{
							association: 'site',
							include: [
								{
									association: 'city',
									include: [
										{
											association: 'state',
											include: ['region']
										}
									]
								}
							]
						},
						{
							association: 'ispLinks',
							attributes: ['id', 'name'],
							through: { attributes: [] }
						}
					]
				})
				return location ? (location.get({ plain: true }) as LocationDto) : null
			}
		})
	}

	/**
	 * @method findByName
	 * @description Retrieves a single Location entity by its name.
	 * Utilizes caching for direct name lookups.
	 * @param {Primitives<LocationName>} name - The name of the Location to search for.
	 * @returns {Promise<LocationDto | null>} A promise that resolves to the Location DTO if found, or null otherwise.
	 */
	async findByName(name: Primitives<LocationName>): Promise<LocationDto | null> {
		return await this.cache.getCachedData<LocationDto | null>({
			cacheKey: `${this.cacheKey}:name:${name}`,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const location = await LocationModel.findOne({ where: { name } })
				return location ? (location.get({ plain: true }) as LocationDto) : null
			}
		})
	}

	/**
	 * @method save
	 * @description Saves a Location entity to the data store. Uses `upsert` for atomic creation or update.
	 * Invalidates relevant cache entries after a successful operation.
	 * @param {LocationPrimitives} payload - The Location data to be saved.
	 * @returns {Promise<void>} A promise that resolves when the save operation is complete.
	 */
	async save(payload: LocationPrimitives): Promise<void> {
		const transaction = await sequelize.transaction()
		try {
			const { isplinks, version: payloadVersion, ...locationData } = payload
			const existing = await LocationModel.findByPk(payload.id, {
				attributes: ['id', 'version'],
				transaction
			})

			let locationInstance: LocationModel | null = null
			if (!existing) {
				locationInstance = await LocationModel.create({ ...locationData, version: 0 }, { transaction })
			} else {
				const expectedVersion = payloadVersion ?? existing.version ?? 0
				const [affectedRows] = await LocationModel.update(
					{ ...locationData, version: expectedVersion + 1 },
					{ where: { id: payload.id, version: expectedVersion }, transaction }
				)
				if (affectedRows === 0) {
					throw new OptimisticConcurrencyError()
				}
				locationInstance = await LocationModel.findByPk(payload.id, { transaction })
			}

			if (locationInstance && isplinks !== undefined) {
				await locationInstance.setIspLinks(isplinks, { transaction })
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			if (error instanceof OptimisticConcurrencyError) {
				throw error
			}
			throw new InvalidArgumentError(
				`Error saving Location: ${error instanceof Error ? error.message : String(error)}`
			)
		}
	}

	/**
	 * @method invalidateLocationCache
	 * @description Invalidates all model series-related cache entries.
	 * Implements LocationCacheInvalidator interface.
	 */
	async invalidate(params?: Primitives<LocationId> | Record<string, string | null | undefined>): Promise<void> {
		await this.cacheInvalidator.invalidate(params)
		if (params && typeof params !== 'string' && params.oldName) {
			await this.cache.removeCachedData({ cacheKey: `${this.cacheKey}:name:${params.oldName}` })
		}
	}
}

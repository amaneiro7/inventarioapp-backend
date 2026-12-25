import { Op, type Model, type ModelStatic, type Transaction } from 'sequelize'
import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { ComputerModels } from '../../domain/entity/ComputerModels'
import { LaptopsModels } from '../../domain/entity/LaptopsModels'
import { MonitorModels } from '../../domain/entity/MonitorModels'
import { ModelPrinters } from '../../domain/entity/ModelPrinters'
import { ModelAssociation } from './ModelAssociation'
import { ModelSeriesModel } from './Schemas/ModelSeriesSchema'
import { KeyboardModels } from '../../domain/entity/KeyboardModels'
import { MouseModels } from '../../domain/entity/MouseModels'
import { CategoryId } from '../../../../Category/Category/domain/valueObject/CategoryId'
import { SequelizeCriteriaConverter } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { GenericCacheInvalidator } from '../../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import { clearModelDataset } from './clearModelDataset'
import type { Criteria } from '../../../../Shared/domain/criteria/Criteria'
import type { CacheService } from '../../../../Shared/domain/CacheService'
import type { Primitives } from '../../../../Shared/domain/value-object/Primitives'
import type { ModelSeriesRepository } from '../../domain/repository/ModelSeriesRepository'
import type { ResponseDB } from '../../../../Shared/domain/ResponseType'
import type { ModelSeriesId } from '../../domain/valueObject/ModelSeriesId'
import type { CacheInvalidator } from '../../../../Shared/domain/repository/CacheInvalidator'
import type { ModelSeriesDto, ModelSeriesPrimitives } from '../../domain/dto/ModelSeries.dto'
import { exportToExcel } from '../../../../Shared/infrastructure/utils/ExcelExporter'

/**
 * @class SequelizeModelSeriesRepository
 * @extends SequelizeCriteriaConverter
 * @implements {ModelSeriesRepository}
 * @description Concrete implementation of the ModelSeriesRepository using Sequelize.
 * Handles data persistence for ModelSeries entities, including caching mechanisms and related model types.
 */
export class SequelizeModelSeriesRepository
	extends SequelizeCriteriaConverter
	implements ModelSeriesRepository, CacheInvalidator
{
	private readonly models = sequelize.models
	private readonly cacheKeyPrefix: string = 'modelSeries'
	private readonly cache: CacheService
	private readonly cacheInvalidator: GenericCacheInvalidator
	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKeyPrefix)
	}

	/**
	 * @method searchAll
	 * @description Retrieves a paginated list of ModelSeries entities based on the provided criteria.
	 * Includes associated categories, brands, and specific model types (computer, laptop, monitor, printer, keyboard, mouse).
	 * Utilizes caching to improve performance for repeated queries.
	 * @param {Criteria} criteria - The criteria for filtering, sorting, and pagination.
	 * @returns {Promise<ResponseDB<ModelSeriesDto>>} A promise that resolves to a paginated response containing ModelSeries DTOs.
	 */
	async searchAll(criteria: Criteria): Promise<ResponseDB<ModelSeriesDto>> {
		const options = this.convert(criteria)
		const modelOption = ModelAssociation.convertFilter(criteria, options)
		return await this.cache.getCachedData<ResponseDB<ModelSeriesDto>>({
			cacheKey: `${this.cacheKeyPrefix}:lists:${criteria.hash()}`,
			criteria,
			ttl: TimeTolive.VERY_LONG,
			fetchFunction: async () => {
				const { rows, count } = await ModelSeriesModel.findAndCountAll(modelOption)
				return {
					total: count,
					data: rows.map(row => row.get({ plain: true }))
				} as ResponseDB<ModelSeriesDto>
			}
		})
	}

	/**
	 * @method matching
	 * @description Retrieves a paginated list of ModelSeries entities that match specific criteria,
	 * often used for more complex filtering logic defined in ModelAssociation.
	 * Utilizes caching for improved performance.
	 * @param {Criteria} criteria - The criteria for filtering, sorting, and pagination.
	 * @returns {Promise<ResponseDB<ModelSeriesDto>>} A promise that resolves to a paginated response containing ModelSeries DTOs.
	 */
	async matching(criteria: Criteria): Promise<ResponseDB<ModelSeriesDto>> {
		const options = this.convert(criteria)
		const modelOption = ModelAssociation.convertFilter(criteria, options)

		return await this.cache.getCachedData<ResponseDB<ModelSeriesDto>>({
			cacheKey: `${this.cacheKeyPrefix}:matching:${criteria.hash()}`,
			criteria,
			ttl: TimeTolive.VERY_LONG,
			fetchFunction: async () => {
				const { rows, count } = await ModelSeriesModel.findAndCountAll(modelOption)
				return {
					data: rows.map(row => row.get({ plain: true })),
					total: count
				} as ResponseDB<ModelSeriesDto>
			}
		})
	}

	/**
	 * @method findById
	 * @description Retrieves a single ModelSeries entity by its unique identifier.
	 * Includes all relevant associated models.
	 * Utilizes caching for direct ID lookups.
	 * @param {string} id - The ID of the ModelSeries to search for.
	 * @returns {Promise<ModelSeriesDto | null>} A promise that resolves to the ModelSeries DTO if found, or null otherwise.
	 */
	async findById(id: string): Promise<ModelSeriesDto | null> {
		return await this.cache.getCachedData<ModelSeriesDto | null>({
			cacheKey: `${this.cacheKeyPrefix}:id:${id}`,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const modelSeries = await ModelSeriesModel.findByPk(id, {
					include: [
						'category',
						'brand',
						'modelComputer',
						'modelLaptop',
						'modelMonitor',
						'modelPrinter',
						'modelKeyboard',
						'modelMouse',
						{
							association: 'processors',
							through: { attributes: [] }
						}
					]
				})
				return modelSeries ? (modelSeries.get({ plain: true }) as ModelSeriesDto) : null
			}
		})
	}

	async findByIds(ids: string[]): Promise<ModelSeriesDto[]> {
		const sortedIds = [...new Set(ids)].sort()
		if (sortedIds.length === 0) return []
		return await this.cache.getCachedData<ModelSeriesDto[]>({
			cacheKey: `${this.cacheKeyPrefix}:ids:${sortedIds.join(',')}`,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const rows = await ModelSeriesModel.findAll({
					where: { id: { [Op.in]: sortedIds } }
				})
				return rows.map(row => row.get({ plain: true })) as ModelSeriesDto[]
			}
		})
	}

	/**
	 * @method searchByCategory
	 * @description Retrieves all ModelSeries entities belonging to a specific category.
	 * Utilizes caching for improved performance.
	 * @param {Primitives<CategoryId>} categoryId - The ID of the category to filter by.
	 * @returns {Promise<ModelSeriesDto[]>} A promise that resolves to an array of ModelSeries DTOs.
	 */
	async searchByCategory(categoryId: Primitives<CategoryId>): Promise<ModelSeriesDto[]> {
		return await this.cache.getCachedData<ModelSeriesDto[]>({
			cacheKey: `${this.cacheKeyPrefix}:category:${categoryId}`,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const rows = await ModelSeriesModel.findAll({
					where: { categoryId },
					include: ['category', 'brand']
				})
				return rows.map(row => row.get({ plain: true })) as ModelSeriesDto[]
			}
		})
	}

	/**
	 * @method findByName
	 * @description Retrieves a single ModelSeries entity by its name.
	 * Utilizes caching for direct name lookups.
	 * @param {string} name - The name of the ModelSeries to search for.
	 * @returns {Promise<ModelSeriesDto | null>} A promise that resolves to the ModelSeries DTO if found, or null otherwise.
	 */
	async findByName(name: string): Promise<ModelSeriesDto | null> {
		return await this.cache.getCachedData<ModelSeriesDto | null>({
			cacheKey: `${this.cacheKeyPrefix}:name:${name}`,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const modelSeries = await ModelSeriesModel.findOne({
					where: { name },
					include: ['category', 'brand']
				})
				return modelSeries ? (modelSeries.get({ plain: true }) as ModelSeriesDto) : null
			}
		})
	}

	/**
	 * @method findByNameAndBrand
	 * @description Retrieves a single ModelSeries entity by its name and brand ID.
	 * @param {string} name - The name of the ModelSeries.
	 * @param {string} brandId - The ID of the Brand.
	 * @returns {Promise<ModelSeriesDto | null>}
	 */
	async findByNameAndBrand(name: string, brandId: string): Promise<ModelSeriesDto | null> {
		return await this.cache.getCachedData<ModelSeriesDto | null>({
			cacheKey: `${this.cacheKeyPrefix}:name:${name}:brand:${brandId}`,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const modelSeries = await ModelSeriesModel.findOne({ where: { name, brandId } })
				return modelSeries ? (modelSeries.get({ plain: true }) as ModelSeriesDto) : null
			}
		})
	}

	/**
	 * @method save
	 * @description Saves a ModelSeries entity to the data store. Uses `upsert` for atomic creation or update.
	 * It also handles the creation/update of associated specific model types (e.g., Computer, Laptop) based on category.
	 * Invalidates relevant cache entries after a successful operation.
	 * @param {ModelSeriesPrimitives} payload - The ModelSeries data to be saved.
	 * @returns {Promise<void>} A promise that resolves when the save operation is complete.
	 */
	async save(payload: ModelSeriesPrimitives): Promise<void> {
		const t = await sequelize.transaction()
		try {
			const { processors } = payload
			// Use upsert for the main ModelSeries entry
			const [modelInstance] = await ModelSeriesModel.upsert(payload, {
				transaction: t,
				returning: true
			})

			// Handle associated model types based on category
			if (ComputerModels.isComputerCategory({ categoryId: payload.categoryId })) {
				await this.upsertAssociatedModel(this.models.ModelComputer, payload, t)
			}
			if (LaptopsModels.isLaptopCategory({ categoryId: payload.categoryId })) {
				await this.upsertAssociatedModel(this.models.ModelLaptop, payload, t)
			}
			if (MonitorModels.isMonitorCategory({ categoryId: payload.categoryId })) {
				await this.upsertAssociatedModel(this.models.ModelMonitor, payload, t)
			}
			if (ModelPrinters.isPrinterCategory({ categoryId: payload.categoryId })) {
				await this.upsertAssociatedModel(this.models.ModelPrinter, payload, t)
			}
			if (KeyboardModels.isKeyboardCategory({ categoryId: payload.categoryId })) {
				await this.upsertAssociatedModel(this.models.ModelKeyboard, payload, t)
			}
			if (MouseModels.isMouseCategory({ categoryId: payload.categoryId })) {
				await this.upsertAssociatedModel(this.models.ModelMouse, payload, t)
			}

			if (modelInstance && processors !== undefined) {
				await modelInstance.setProcessors(processors, { transaction: t })
			}

			await t.commit()
		} catch (error: unknown) {
			await t.rollback()
			let errorMessage = 'An unknown error occurred while saving the model series.'
			if (error instanceof Error) {
				errorMessage = `Error saving model series: ${error.message}`
			} else if (typeof error === 'string') {
				errorMessage = `Error saving model series: ${error}`
			}
			throw new InvalidArgumentError(errorMessage)
		}
	}

	/**
	 * @private
	 * @method upsertAssociatedModel
	 * @description Helper method to perform an upsert operation on an associated model.
	 * @param {any} model - The Sequelize model for the associated entity (e.g., ModelComputer).
	 * @param {ModelSeriesPrimitives} payload - The data for the associated model.
	 * @param {Transaction} transaction - The Sequelize transaction to use.
	 * @returns {Promise<void>}
	 */
	private async upsertAssociatedModel(
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		model: ModelStatic<Model<any, any>>,
		payload: ModelSeriesPrimitives,
		transaction: Transaction
	): Promise<void> {
		// Assuming the associated models also have an 'id' field that matches modelSeriesId
		await model.upsert({ modelSeriesId: payload.id, ...payload }, { transaction })
	}

	/**
	 * @method remove
	 * @description Deletes a ModelSeries entity from the data store by its unique identifier.
	 * Invalidates relevant cache entries after a successful deletion.
	 * @param {string} id - The ID of the ModelSeries to remove.
	 * @returns {Promise<void>} A promise that resolves when the remove operation is complete.
	 */
	async remove(id: string): Promise<void> {
		await ModelSeriesModel.destroy({ where: { id } })
	}

	/**
	 * @method donwload
	 * @description Generates an Excel file (buffer) containing model series data based on provided criteria.
	 * @param {Criteria} criteria - The criteria for filtering the data to be downloaded.
	 * @returns {Promise<Buffer>} A promise that resolves to an Excel file buffer.
	 */
	async donwload(criteria: Criteria): Promise<Buffer> {
		const { data } = await this.matching(criteria)
		const wbData = clearModelDataset({ models: data })

		return exportToExcel(wbData, {
			title: 'Reporte de Inventario de Modelos',
			subject: 'Inventario de Models'
		})
	}

	/**
	 * @method invalidateModelSeriesCache
	 * @description Invalidates all model series-related cache entries.
	 * Implements ModelSeriesCacheInvalidator interface.
	 */
	async invalidate(params?: Primitives<ModelSeriesId> | Record<string, string | null | undefined>): Promise<void> {
		await this.cacheInvalidator.invalidate(params)
		if (params && typeof params !== 'string') {
			const promises: Promise<void>[] = []
			if (params.oldName) {
				promises.push(
					this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:name:${params.oldName}` })
				)
			}
			if (params.categoryId) {
				promises.push(
					this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:category:${params.categoryId}` })
				)
			}
			if (params.oldCategoryId) {
				promises.push(
					this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:category:${params.oldCategoryId}` })
				)
			}
			if (params.name && params.brandId) {
				promises.push(
					this.cache.removeCachedData({
						cacheKey: `${this.cacheKeyPrefix}:name:${params.name}:brand:${params.brandId}`
					})
				)
			}
			if (params.oldName || params.oldBrandId) {
				const prevName = params.oldName ?? params.name
				const prevBrandId = params.oldBrandId ?? params.brandId
				if (prevName && prevBrandId) {
					promises.push(
						this.cache.removeCachedData({
							cacheKey: `${this.cacheKeyPrefix}:name:${prevName}:brand:${prevBrandId}`
						})
					)
				}
			}
			if (promises.length > 0) {
				await Promise.all(promises)
			}
		}
	}
}

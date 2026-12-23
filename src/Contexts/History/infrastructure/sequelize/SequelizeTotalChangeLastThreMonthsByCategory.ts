import { Op } from 'sequelize'
import { sequelize } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { HistoryModel } from './HistorySchema'
import { historyEntityTypes } from '../../domain/valueObject/HistoryEntityType'
import { TimeTolive } from '../../../Shared/domain/CacheRepository'
import { CacheService } from '../../../Shared/domain/CacheService'
import { MainCategoryList } from '../../../Category/MainCategory/domain/MainCategoryDefaultData'
import { type TotalChangeLastThreMonthsByCategoryRepository } from '../../domain/repository/TotalChangeLastThreMonthsByCategoryRepository'

// Interface for the raw data returned from the Sequelize query
interface RawHistoryData {
	name: string
	count: string | number
	createdAt: Date
}

// Interface for the grouped result by month and category
interface GroupedResult {
	[month: string]: { [categoryName: string]: number }
}

/**
 * @class SequelizeTotalChangeLastThreMonthsByCategoryRepository
 * @implements {TotalChangeLastThreMonthsByCategoryRepository}
 * @description Repository for retrieving aggregated history data showing changes by category
 * over the last few months. Utilizes caching for performance.
 */
export class SequelizeTotalChangeLastThreMonthsByCategoryRepository implements TotalChangeLastThreMonthsByCategoryRepository {
	private readonly cacheKey: string = 'histories'
	private readonly cache: CacheService
	constructor({ cache }: { cache: CacheService }) {
		this.cache = cache
	}

	/**
	 * @method run
	 * @description Fetches and aggregates historical data of changes by category for a specified number of months.
	 * The data is cached to improve subsequent requests.
	 * @param {{ months?: number }} params - An object containing the number of months to look back.
	 * @param {number} [params.months=2] - The number of past months to include in the report (e.g., 2 for the last 3 months).
	 * @returns {Promise<object>} A promise that resolves to an aggregated object of changes by month and category.
	 */
	async run({
		months = 2,
		allowedCategoryIds = null
	}: {
		months?: number
		allowedCategoryIds?: string[] | null
	}): Promise<{ name: string }[]> {
		if (allowedCategoryIds !== null && allowedCategoryIds.length === 0) {
			return []
		}
		const sortedCategories = allowedCategoryIds !== null ? [...allowedCategoryIds].sort() : null
		const scopeKey = sortedCategories !== null ? `:cats:${sortedCategories.join(',')}` : ''
		// Ensure the cache key is unique for different 'months' and ABAC category scope values.
		const specificCacheKey = `${this.cacheKey}:lists:totalChangeLastThreMonthsByCategory:${months}${scopeKey}`

		return await this.cache.getCachedData({
			cacheKey: specificCacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const cutoffDate = new Date()
				cutoffDate.setMonth(cutoffDate.getMonth() - months)

				const categoryWhere: Record<string | symbol, unknown> = {
					[Op.not]: {
						mainCategoryId: [
							MainCategoryList.PARTS,
							MainCategoryList.FINANTIALPRINTER,
							MainCategoryList.PRINTERS
						]
					}
				}
				if (sortedCategories !== null) {
					categoryWhere.id = { [Op.in]: sortedCategories }
				}

				const monthTruncExpr = sequelize.fn('DATE_TRUNC', 'month', sequelize.col('History.created_at'))
				const lastActiviries = (await HistoryModel.findAll({
					attributes: [
						[sequelize.col('device.category.name'), 'name'],
						[sequelize.fn('COUNT', sequelize.col('*')), 'count'],
						[monthTruncExpr, 'createdAt']
					],
					include: [
						{
							association: 'device',
							attributes: [],
							required: true,
							include: [
								{
									association: 'category',
									attributes: [],
									where: categoryWhere
								}
							]
						}
					],
					where: {
						entityType: historyEntityTypes.DEVICE,
						deviceId: {
							[Op.ne]: null
						},
						createdAt: {
							[Op.gte]: cutoffDate
						}
					},
					group: ['device.category.name', monthTruncExpr],
					order: [
						[monthTruncExpr, 'ASC'],
						[sequelize.col('device.category.name'), 'ASC']
					],
					raw: true
				})) as unknown as RawHistoryData[]

				// Use reduce to group and aggregate data more efficiently.
				const groupedResult = lastActiviries.reduce((acc: GroupedResult, history) => {
					const { name, count, createdAt } = history
					const countNumber = Number(count)

					if (name) {
						const monthFormatted = new Intl.DateTimeFormat('es-ES', { month: 'long' }).format(createdAt)

						// Initialize month entry if it doesn't exist
						acc[monthFormatted] = acc[monthFormatted] || {}

						// Aggregate count for the category within the month
						acc[monthFormatted][name] = (acc[monthFormatted][name] || 0) + countNumber
					}
					return acc
				}, {})

				// Transform the grouped object into the final array format.
				const finalResult = Object.keys(groupedResult).map(month => {
					const monthData = { name: month }
					Object.assign(monthData, groupedResult[month])
					return monthData
				})

				return finalResult
			}
		})
	}
}

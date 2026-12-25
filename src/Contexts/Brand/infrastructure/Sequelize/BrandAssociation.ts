import { type FindOptions, type IncludeOptions } from 'sequelize'
import { type Criteria } from '../../../Shared/domain/criteria/Criteria'

/**
 * @class BrandAssociation
 * @description A utility class to build Sequelize query options for the Brand model,
 * specifically for handling associations and their filters.
 */
export class BrandAssociation {
	/**
	 * @static
	 * @method convertFilter
	 * @description Modifies a Sequelize `FindOptions` object to include Brand associations
	 * and applies a filter based on the `categoryId` if present in the criteria.
	 *
	 * @param {Criteria} criteria The criteria object, which may contain a `categoryId` filter.
	 * @param {FindOptions} options The base Sequelize options object to be modified.
	 * @returns {FindOptions} The enhanced Sequelize `FindOptions` object with associations.
	 */
	static convertFilter(criteria: Criteria, options: FindOptions): FindOptions {
		const whereFilters = { ...options.where }

		const categoryInclude: IncludeOptions = {
			association: 'categories',
			attributes: ['id', 'name', 'mainCategoryId'],
			through: { attributes: [] }
		}

		options.include = [categoryInclude]

		const categoryWhere: Record<string, unknown> = {}

		// If a categoryId filter exists, accumulate it on the association include
		if ('categoryId' in whereFilters) {
			categoryWhere.id = whereFilters.categoryId
			delete whereFilters.categoryId
		}
		// If a mainCategoryId filter exists, accumulate it without overwriting categoryId
		if ('mainCategoryId' in whereFilters) {
			categoryWhere.mainCategoryId = whereFilters.mainCategoryId
			delete whereFilters.mainCategoryId
		}

		if (Object.keys(categoryWhere).length > 0) {
			categoryInclude.where = categoryWhere
		}

		options.where = whereFilters

		return options
	}
}

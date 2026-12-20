import { type FindOptions, Op, type WhereOptions } from 'sequelize'
import { type Filter } from '../../../domain/criteria/Filter'
import { type Criteria } from '../../../domain/criteria/Criteria'

/**
 * @description Defines a mapping from domain field names to database column names.
 * @example { 'productId': 'product_id' }
 */
export type Mappings = { [key: string]: string }

/**
 * @class SequelizeCriteriaConverter
 * @description Converts a domain-specific Criteria object into a Sequelize FindOptions object.
 * It handles the transformation of filters, ordering, and pagination into a type-safe Sequelize query.
 */
export class SequelizeCriteriaConverter {
	/**
	 * @method convert
	 * @description The main method to convert a Criteria object to Sequelize FindOptions.
	 * @param {Criteria} criteria - The domain criteria object.
	 * @param {Mappings} [mappings={}] - An optional mapping of domain fields to database fields.
	 * @returns {FindOptions} A Sequelize-compatible query options object.
	 */
	convert(criteria: Criteria, mappings: Mappings = {}): FindOptions {
		const query: FindOptions = {}

		if (criteria.hasFilters()) {
			query.where = this.generateWhereQueryFromFilters(criteria.filters.value, mappings)
		}
		if (criteria.hasOrder()) {
			const orderBy = mappings[criteria.order.orderBy.value] ?? criteria.order.orderBy.value
			query.order = [[orderBy, criteria.order.orderType.value]]
		}

		if (criteria.pageSize) {
			query.limit = criteria.pageSize
		}

		if (criteria.pageSize && criteria.pageNumber) {
			query.offset = (criteria.pageNumber - 1) * criteria.pageSize
		}

		return query
	}

	private generateWhereQueryFromFilters(filters: Filter[], mappings: Mappings = {}): WhereOptions {
		return filters.reduce((acc: WhereOptions, filter) => {
			const field = mappings[filter.field.value] ?? filter.field.value
			const value = filter.value.value
			const condition = this.generateCondition(field, Op.iLike, `%${value}%`) // Default iLike condition

			if (filter.operator.isOR()) {
				return {
					...acc,
					//@ts-expect-error Sequelize
					[Op.or]: [...((acc[Op.or] as WhereOptions[]) ?? []), condition]
				}
			}
			if (filter.operator.isAND()) {
				return {
					...acc,
					//@ts-expect-error Sequelize
					[Op.and]: [...((acc[Op.and] as WhereOptions[]) ?? []), condition]
				}
			}

			if (filter.operator.isContains()) {
				return this.appendCondition(acc, field, Op.iLike, `%${value}%`)
			}

			if (filter.operator.isNotContains()) {
				return this.appendCondition(acc, field, Op.notILike, `%${value}%`)
			}

			if (filter.operator.isNotEquals()) {
				return this.appendCondition(acc, field, Op.ne, value)
			}

			if (filter.operator.isGreaterThan()) {
				return this.appendCondition(acc, field, Op.gt, value)
			}

			if (filter.operator.isGreaterThanOrEqual()) {
				return this.appendCondition(acc, field, Op.gte, value)
			}
			if (filter.operator.isLowerThan()) {
				return this.appendCondition(acc, field, Op.lt, value)
			}
			if (filter.operator.isLowerThanOrEqual()) {
				return this.appendCondition(acc, field, Op.lte, value)
			}
			if (filter.operator.isIn()) {
				const list = Array.isArray(value)
					? value
					: String(value)
							.split(',')
							.map(v => v.trim())
							.filter(Boolean)
				return this.appendCondition(acc, field, Op.in, list)
			}

			// Default case, assuming equality if no specific operator matches
			return this.appendCondition(acc, field, Op.eq, value)
		}, {})
	}

	private appendCondition(
		acc: WhereOptions,
		field: string,
		operator: symbol,
		value: string | boolean | number | string[]
	): WhereOptions {
		const typedAcc = acc as Record<string | symbol, unknown>
		const existingField = typedAcc[field] as Record<symbol, unknown> | undefined

		if (!existingField) {
			return { ...acc, ...this.generateCondition(field, operator, value) }
		}

		if (!(operator in existingField)) {
			return {
				...acc,
				[field]: {
					...existingField,
					[operator]: value
				}
			}
		}

		const existingAnd = Array.isArray(typedAcc[Op.and]) ? (typedAcc[Op.and] as WhereOptions[]) : []
		return {
			...acc,
			[Op.and]: [...existingAnd, this.generateCondition(field, operator, value)]
		}
	}

	private generateCondition(
		field: string,
		operator: symbol,
		value: string | boolean | number | string[]
	): WhereOptions {
		return { [field]: { [operator]: value } }
	}
}

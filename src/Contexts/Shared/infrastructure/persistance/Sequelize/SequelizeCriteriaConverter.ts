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
		const acc: Record<string | symbol, unknown> = {}

		for (const filter of filters) {
			const field = mappings[filter.field.value] ?? filter.field.value
			const value = filter.value.value
			const condition = this.generateCondition(field, Op.iLike, `%${value}%`) // Default iLike condition

			if (filter.operator.isOR()) {
				const existingOr = Array.isArray(acc[Op.or]) ? (acc[Op.or] as WhereOptions[]) : []
				existingOr.push(condition)
				acc[Op.or] = existingOr
				continue
			}
			if (filter.operator.isAND()) {
				const existingAnd = Array.isArray(acc[Op.and]) ? (acc[Op.and] as WhereOptions[]) : []
				existingAnd.push(condition)
				acc[Op.and] = existingAnd
				continue
			}

			if (filter.operator.isContains()) {
				this.appendCondition(acc, field, Op.iLike, `%${value}%`)
				continue
			}

			if (filter.operator.isNotContains()) {
				this.appendCondition(acc, field, Op.notILike, `%${value}%`)
				continue
			}

			if (filter.operator.isNotEquals()) {
				this.appendCondition(acc, field, Op.ne, value)
				continue
			}

			if (filter.operator.isGreaterThan()) {
				this.appendCondition(acc, field, Op.gt, value)
				continue
			}

			if (filter.operator.isGreaterThanOrEqual()) {
				this.appendCondition(acc, field, Op.gte, value)
				continue
			}
			if (filter.operator.isLowerThan()) {
				this.appendCondition(acc, field, Op.lt, value)
				continue
			}
			if (filter.operator.isLowerThanOrEqual()) {
				this.appendCondition(acc, field, Op.lte, value)
				continue
			}
			if (filter.operator.isIn()) {
				const list = Array.isArray(value)
					? value
					: String(value)
							.split(',')
							.map(v => v.trim())
							.filter(Boolean)
				this.appendCondition(acc, field, Op.in, list)
				continue
			}

			// Default case, assuming equality if no specific operator matches
			this.appendCondition(acc, field, Op.eq, value)
		}

		return acc as WhereOptions
	}

	private appendCondition(
		typedAcc: Record<string | symbol, unknown>,
		field: string,
		operator: symbol,
		value: string | boolean | number | string[]
	): void {
		const existingField = typedAcc[field] as Record<symbol, unknown> | undefined

		if (!existingField) {
			typedAcc[field] = { [operator]: value }
			return
		}

		if (!(operator in existingField)) {
			existingField[operator] = value
			return
		}

		const existingAnd = Array.isArray(typedAcc[Op.and]) ? (typedAcc[Op.and] as WhereOptions[]) : []
		existingAnd.push(this.generateCondition(field, operator, value))
		typedAcc[Op.and] = existingAnd
	}

	private generateCondition(
		field: string,
		operator: symbol,
		value: string | boolean | number | string[]
	): WhereOptions {
		return { [field]: { [operator]: value } }
	}
}

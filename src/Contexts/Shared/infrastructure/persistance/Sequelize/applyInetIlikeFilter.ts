import { Op, type WhereOptions } from 'sequelize'
import { sequelize } from './SequelizeConfig'

interface ApplyInetIlikeFilterParams {
	sourceWhere: WhereOptions
	targetWhere: WhereOptions
	filterKey: string
	column: string
}

/**
 * Applies a parameterized `CAST(column AS TEXT) ILIKE pattern` condition onto
 * `targetWhere[Op.and]` for PostgreSQL INET/CIDR filters, deleting `filterKey`
 * from `sourceWhere` once processed.
 */
export function applyInetIlikeFilter({
	sourceWhere,
	targetWhere,
	filterKey,
	column
}: ApplyInetIlikeFilterParams): void {
	if (typeof sourceWhere !== 'object' || sourceWhere === null || Array.isArray(sourceWhere)) return

	const typedSource = sourceWhere as Record<string | symbol, unknown>
	if (!(filterKey in typedSource)) return

	const rawFilter = typedSource[filterKey] as { [key: symbol]: unknown } | string
	const rawValue =
		typeof rawFilter === 'string' ? rawFilter : String(rawFilter[Object.getOwnPropertySymbols(rawFilter)[0]] ?? '')
	const pattern = rawValue.includes('%') ? rawValue : `%${rawValue}%`

	const typedTarget = targetWhere as Record<symbol, WhereOptions[]>
	const existingAnd: WhereOptions[] = Array.isArray(typedTarget[Op.and]) ? typedTarget[Op.and] : []

	typedTarget[Op.and] = [
		...existingAnd,
		sequelize.where(sequelize.cast(sequelize.col(column), 'TEXT'), {
			[Op.iLike]: pattern
		})
	]

	delete typedSource[filterKey]
}

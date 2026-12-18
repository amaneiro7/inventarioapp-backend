import { Op } from 'sequelize'
import { SequelizeCriteriaConverter } from '../../../src/Contexts/Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { Criteria } from '../../../src/Contexts/Shared/domain/criteria/Criteria'
import { Operator } from '../../../src/Contexts/Shared/domain/criteria/FilterOperator'

describe('SequelizeCriteriaConverter', () => {
	const converter = new SequelizeCriteriaConverter()

	it('should translate NOT_CONTAINS to Op.notILike with wildcards', () => {
		const criteria = Criteria.fromPrimitives(
			[{ field: 'serial', operator: Operator.NOT_CONTAINS, value: 'ABC' }],
			undefined,
			undefined
		)

		const options = converter.convert(criteria)
		const where = options.where as Record<string, Record<symbol, string>>
		expect(where.serial[Op.notILike]).toBe('%ABC%')
	})

	it('should accumulate multiple filters on the same field without overwriting earlier conditions', () => {
		const criteria = Criteria.fromPrimitives(
			[
				{ field: 'createdAt', operator: Operator.GREATER_THAN_OR_EQUAL, value: '2026-01-01' },
				{ field: 'createdAt', operator: Operator.LOWER_THAN_OR_EQUAL, value: '2026-12-31' },
				{ field: 'categoryId', operator: Operator.NOT_EQUAL, value: 'cat-1' },
				{ field: 'categoryId', operator: Operator.NOT_EQUAL, value: 'cat-2' }
			],
			undefined,
			undefined
		)

		const options = converter.convert(criteria)
		const where = options.where as Record<string | symbol, unknown>

		const createdAtWhere = where.createdAt as Record<symbol, string>
		expect(createdAtWhere[Op.gte]).toBe('2026-01-01')
		expect(createdAtWhere[Op.lte]).toBe('2026-12-31')

		const categoryWhere = where.categoryId as Record<symbol, string>
		expect(categoryWhere[Op.ne]).toBe('cat-1')

		const andConditions = where[Op.and] as Array<Record<string, Record<symbol, string>>>
		expect(andConditions).toHaveLength(1)
		expect(andConditions[0].categoryId[Op.ne]).toBe('cat-2')
	})

	it('should apply field mappings to order clause', () => {
		const criteria = Criteria.fromPrimitives([], 'createdAt', 'desc')
		const options = converter.convert(criteria, { createdAt: 'created_at' })
		expect(options.order).toEqual([['created_at', 'desc']])
	})
})

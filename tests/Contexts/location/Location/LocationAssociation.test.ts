import { Op } from 'sequelize'
import { LocationAssociation } from '../../../../src/Contexts/Location/Location/infrastructure/sequelize/LocationAssociation'
import { Criteria } from '../../../../src/Contexts/Shared/domain/criteria/Criteria'
import { InvalidArgumentError } from '../../../../src/Contexts/Shared/domain/errors/ApiError'

describe('LocationAssociation', () => {
	it('should parameterize subnet filter with CAST to TEXT and Op.iLike while removing raw subnet key', () => {
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)
		const rawSubnet = "10.20.30' OR '1'='1"
		const result = LocationAssociation.convertFilter(criteria, {
			where: {
				subnet: {
					[Op.iLike]: rawSubnet
				}
			}
		})

		const resultWhere = result.where as Record<string | symbol, unknown>
		expect(resultWhere.subnet).toBeUndefined()

		const andConditions = resultWhere[Op.and] as unknown[]
		expect(Array.isArray(andConditions)).toBe(true)
		expect(andConditions).toHaveLength(1)

		const whereCondition = andConditions[0] as {
			attribute: { type: string; val: { col: string } }
			logic: Record<symbol, string>
		}
		expect(whereCondition.attribute.type).toBe('TEXT')
		expect(whereCondition.attribute.val.col).toBe('Location.subnet')
		expect(whereCondition.logic[Op.iLike]).toBe(`%${rawSubnet}%`)
	})

	it('should preserve existing Op.and conditions and keep explicit wildcard pattern in subnet', () => {
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)
		const existingCondition = { name: 'Agencia' }
		const result = LocationAssociation.convertFilter(criteria, {
			where: {
				[Op.and]: [existingCondition],
				subnet: {
					[Op.iLike]: '192.168.%'
				}
			}
		})

		const resultWhere = result.where as Record<symbol, unknown[]>
		const andConditions = resultWhere[Op.and]
		expect(andConditions).toHaveLength(2)
		expect(andConditions[0]).toEqual(existingCondition)

		const whereCondition = andConditions[1] as {
			logic: Record<symbol, string>
		}
		expect(whereCondition.logic[Op.iLike]).toBe('192.168.%')
	})

	it('should support allowed orderBy fields with both uppercase and lowercase orderType', () => {
		const cases: Array<{ field: string; direction: string; expected: unknown[] }> = [
			{ field: 'name', direction: 'ASC', expected: [['name', 'asc']] },
			{ field: 'typeOfSiteId', direction: 'DESC', expected: [['typeOfSite', 'name', 'desc']] },
			{ field: 'locationStatusId', direction: 'asc', expected: [['locationStatus', 'name', 'asc']] },
			{ field: 'subnet', direction: 'desc', expected: [['subnet', 'desc']] },
			{ field: 'updatedAt', direction: 'DESC', expected: [['updatedAt', 'desc']] }
		]

		for (const testCase of cases) {
			const criteria = Criteria.fromPrimitives([], testCase.field, testCase.direction, 10, 1)
			const result = LocationAssociation.convertFilter(criteria, {
				order: [[testCase.field, criteria.order.orderType.value]]
			})
			expect(result.order).toEqual(testCase.expected)
		}
	})

	it('should reject disallowed orderBy fields with InvalidArgumentError', () => {
		const criteria = Criteria.fromPrimitives([], 'unknownField', 'ASC', 10, 1)
		expect(() =>
			LocationAssociation.convertFilter(criteria, {
				order: [['unknownField', criteria.order.orderType.value]]
			})
		).toThrow(InvalidArgumentError)
	})
})

import { Op } from 'sequelize'
import { randomUUID } from 'node:crypto'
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

		expect(result.subQuery).toBe(false)
		const includeAliases = (result.include as Array<{ association: string }>).map(inc => inc.association)
		expect(includeAliases).toEqual(['site', 'typeOfSite', 'locationStatus'])
		expect(includeAliases).not.toContain('ispLinks')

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

	it('should support allowed orderBy fields including nested geographic paths with uppercase and lowercase orderType', () => {
		const cases: Array<{ field: string; direction: string; expected: unknown[] }> = [
			{ field: 'name', direction: 'ASC', expected: [['name', 'asc']] },
			{ field: 'typeOfSiteId', direction: 'DESC', expected: [['typeOfSite', 'name', 'desc']] },
			{ field: 'locationStatusId', direction: 'asc', expected: [['locationStatus', 'name', 'asc']] },
			{ field: 'subnet', direction: 'desc', expected: [['subnet', 'desc']] },
			{ field: 'updatedAt', direction: 'DESC', expected: [['updatedAt', 'desc']] },
			{ field: 'createdAt', direction: 'ASC', expected: [['createdAt', 'asc']] },
			{ field: 'siteId', direction: 'ASC', expected: [['site', 'name', 'asc']] },
			{ field: 'cityId', direction: 'DESC', expected: [['site', 'city', 'name', 'desc']] },
			{ field: 'stateId', direction: 'ASC', expected: [['site', 'city', 'state', 'name', 'asc']] },
			{ field: 'regionId', direction: 'DESC', expected: [['site', 'city', 'state', 'region', 'name', 'desc']] },
			{
				field: 'administrativeRegionId',
				direction: 'ASC',
				expected: [['site', 'city', 'state', 'region', 'administrativeRegion', 'name', 'asc']]
			}
		]

		for (const testCase of cases) {
			const criteria = Criteria.fromPrimitives([], testCase.field, testCase.direction, 10, 1)
			const result = LocationAssociation.convertFilter(criteria, {
				order: [[testCase.field, criteria.order.orderType.value]]
			})
			expect(result.order).toEqual(testCase.expected)
			expect(result.subQuery).toBe(false)
		}
	})

	it('should translate ispLinkId Op.eq, Op.in, and Op.ne filters to EXISTS/NOT EXISTS while coexisting with subnet and existing Op.and', () => {
		const ispId1 = randomUUID()
		const ispId2 = randomUUID()
		const criteria = Criteria.fromPrimitives([], 'regionId', 'ASC', 10, 1)

		const eqResult = LocationAssociation.convertFilter(criteria, {
			where: {
				[Op.and]: [{ name: 'Agencia' }],
				ispLinkId: { [Op.eq]: ispId1 },
				subnet: { [Op.iLike]: '10.20.' }
			}
		})
		const eqWhere = eqResult.where as Record<string | symbol, unknown>
		expect(eqWhere.ispLinkId).toBeUndefined()
		expect(eqWhere.subnet).toBeUndefined()
		const eqAnd = eqWhere[Op.and] as Array<{ val?: string }>
		expect(eqAnd).toHaveLength(3)
		expect(eqAnd[0]).toEqual({ name: 'Agencia' })
		expect(eqAnd[1].val).toContain('EXISTS (SELECT 1 FROM "location_isp_link" AS "lil"')
		expect(eqAnd[1].val).toContain(`"lil"."isp_link_id" = '${ispId1}'`)

		const inResult = LocationAssociation.convertFilter(criteria, {
			where: {
				ispLinkId: { [Op.in]: [ispId1, ispId2] }
			}
		})
		const inAnd = (inResult.where as Record<symbol, Array<{ val: string }>>)[Op.and]
		expect(inAnd[0].val).toContain(`EXISTS (SELECT 1 FROM "location_isp_link" AS "lil"`)
		expect(inAnd[0].val).toContain(`IN ('${ispId1}', '${ispId2}')`)

		const neResult = LocationAssociation.convertFilter(criteria, {
			where: {
				ispLinkId: { [Op.ne]: ispId1 }
			}
		})
		const neAnd = (neResult.where as Record<symbol, Array<{ val: string }>>)[Op.and]
		expect(neAnd[0].val).toContain('NOT EXISTS (SELECT 1 FROM "location_isp_link" AS "lil"')
		expect(neAnd[0].val).toContain(`"lil"."isp_link_id" = '${ispId1}'`)
	})

	it('should reject invalid UUID in ispLinkId filter with InvalidArgumentError', () => {
		const criteria = Criteria.fromPrimitives([], 'regionId', 'ASC', 10, 1)
		expect(() =>
			LocationAssociation.convertFilter(criteria, {
				where: {
					ispLinkId: { [Op.eq]: "not-a-uuid' OR '1'='1" }
				}
			})
		).toThrow(InvalidArgumentError)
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

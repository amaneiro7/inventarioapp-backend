import { type IncludeOptions, Op } from 'sequelize'
import { Criteria } from '../../../../src/Contexts/Shared/domain/criteria/Criteria'
import { LocationMonitoringAssociation } from '../../../../src/Contexts/Location/LocationMonitoring/infra/sequelize/LocationMonitoringAssociation'
import { LocationMonitoringDashboardAssociation } from '../../../../src/Contexts/Location/LocationMonitoring/infra/sequelize/LocationMonitoringDashboardAssociation'
import { LocationMonitoringDashboardByLocationAssociation } from '../../../../src/Contexts/Location/LocationMonitoring/infra/sequelize/LocationMonitoringDashboardByLocationAssociation'
import { LocationMonitoringDashboardByStateAssociation } from '../../../../src/Contexts/Location/LocationMonitoring/infra/sequelize/LocationMonitoringDashboardByStateAssociation'

describe('LocationMonitoring associations subnet filter', () => {
	it.each([
		[
			'LocationMonitoringAssociation.convertFilter',
			LocationMonitoringAssociation.convertFilter.bind(LocationMonitoringAssociation)
		],
		[
			'LocationMonitoringDashboardAssociation.buildDashboardFindOptions',
			LocationMonitoringDashboardAssociation.buildDashboardFindOptions.bind(
				LocationMonitoringDashboardAssociation
			)
		],
		[
			'LocationMonitoringDashboardByLocationAssociation.buildDashboardFindOptions',
			LocationMonitoringDashboardByLocationAssociation.buildDashboardFindOptions.bind(
				LocationMonitoringDashboardByLocationAssociation
			)
		],
		[
			'LocationMonitoringDashboardByStateAssociation.buildDashboardFindOptions',
			LocationMonitoringDashboardByStateAssociation.buildDashboardFindOptions.bind(
				LocationMonitoringDashboardByStateAssociation
			)
		]
	])('%s parameterizes subnet filter on location include without raw interpolation', (_label, buildOptions) => {
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)
		const rawSubnet = "10.0.1' OR '1'='1"
		const result = buildOptions(criteria, {
			where: {
				subnet: {
					[Op.iLike]: rawSubnet
				}
			}
		})

		const rootWhere = result.where as Record<string | symbol, unknown>
		expect(rootWhere.subnet).toBeUndefined()

		const includes = result.include as IncludeOptions[]
		const locationInclude = includes.find(inc => typeof inc === 'object' && inc.association === 'location')
		expect(locationInclude?.where).toBeDefined()

		const locationWhere = locationInclude?.where as Record<string | symbol, unknown>
		expect(locationWhere.subnet).toEqual({ [Op.ne]: null })

		const andConditions = locationWhere[Op.and] as unknown[]
		expect(Array.isArray(andConditions)).toBe(true)
		expect(andConditions).toHaveLength(1)

		const whereCondition = andConditions[0] as {
			attribute: { type: string; val: { col: string } }
			logic: Record<symbol, string>
		}
		expect(whereCondition.attribute.type).toBe('TEXT')
		expect(whereCondition.attribute.val.col).toBe('location.subnet')
		expect(whereCondition.logic[Op.iLike]).toBe(`%${rawSubnet}%`)
	})
})

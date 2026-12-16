import { type IncludeOptions, Op } from 'sequelize'
import { Criteria } from '../../../../src/Contexts/Shared/domain/criteria/Criteria'
import { DeviceMonitoringAssociation } from '../../../../src/Contexts/Device/DeviceMonitoring/infra/sequelize/DeviceMonitoringAssociation'
import { DeviceMonitoringDashboardAssociation } from '../../../../src/Contexts/Device/DeviceMonitoring/infra/sequelize/DeviceMonitoringDashboardAssociation'
import { DeviceMonitoringDashboardByLocationAssociation } from '../../../../src/Contexts/Device/DeviceMonitoring/infra/sequelize/DeviceMonitoringDashboardByLocationAssociation'
import { DeviceMonitoringDashboardByStateAssociation } from '../../../../src/Contexts/Device/DeviceMonitoring/infra/sequelize/DeviceMonitoringDashboardByStateAssociation'

describe('DeviceMonitoring associations ipAddress filter', () => {
	it.each([
		[
			'DeviceMonitoringAssociation.convertFilter',
			DeviceMonitoringAssociation.convertFilter.bind(DeviceMonitoringAssociation)
		],
		[
			'DeviceMonitoringDashboardAssociation.buildDashboardFindOptions',
			DeviceMonitoringDashboardAssociation.buildDashboardFindOptions.bind(DeviceMonitoringDashboardAssociation)
		],
		[
			'DeviceMonitoringDashboardByLocationAssociation.buildDashboardFindOptions',
			DeviceMonitoringDashboardByLocationAssociation.buildDashboardFindOptions.bind(
				DeviceMonitoringDashboardByLocationAssociation
			)
		],
		[
			'DeviceMonitoringDashboardByStateAssociation.buildDashboardFindOptions',
			DeviceMonitoringDashboardByStateAssociation.buildDashboardFindOptions.bind(
				DeviceMonitoringDashboardByStateAssociation
			)
		]
	])('%s uses device->computer.ip_address alias when filtering by ipAddress', (_label, buildOptions) => {
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)
		const rawIp = '192.168.10'
		const result = buildOptions(criteria, {
			where: {
				ipAddress: {
					[Op.iLike]: rawIp
				}
			}
		})

		const rootWhere = result.where as Record<string | symbol, unknown>
		expect(rootWhere.ipAddress).toBeUndefined()

		const includes = result.include as IncludeOptions[]
		const deviceInclude = includes.find(inc => typeof inc === 'object' && inc.association === 'device')
		const deviceIncludes = deviceInclude?.include as IncludeOptions[]
		const computerInclude = deviceIncludes.find(inc => typeof inc === 'object' && inc.association === 'computer')

		expect(computerInclude?.where).toBeDefined()
		const computerWhere = computerInclude?.where as Record<string | symbol, unknown>
		expect(computerWhere.ipAddress).toEqual({ [Op.ne]: null })

		const andConditions = computerWhere[Op.and] as unknown[]
		expect(Array.isArray(andConditions)).toBe(true)
		expect(andConditions).toHaveLength(1)

		const whereCondition = andConditions[0] as {
			attribute: { type: string; val: { col: string } }
			logic: Record<symbol, string>
		}
		expect(whereCondition.attribute.type).toBe('TEXT')
		expect(whereCondition.attribute.val.col).toBe('device->computer.ip_address')
		expect(whereCondition.logic[Op.iLike]).toBe(`%${rawIp}%`)
	})
})

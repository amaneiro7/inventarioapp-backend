import { type IncludeOptions } from 'sequelize'
import { DeviceAssociation } from '../../../../../src/Contexts/Device/Device/infrastructure/sequelize/DeviceAssociation'
import { Criteria } from '../../../../../src/Contexts/Shared/domain/criteria/Criteria'

describe('DeviceAssociation', () => {
	it('should configure peripherals with separate: true (including parentDeviceId) and parentDevice as a lightweight belongsTo include', () => {
		const criteria = Criteria.fromPrimitives([], 'cityId', 'asc', 10, 1)
		const result = new DeviceAssociation().convertFilterLocation(criteria, {
			where: {},
			order: [['cityId', 'asc']],
			limit: 10,
			offset: 0
		})

		const includes = result.include as IncludeOptions[]
		const peripheralsInclude = includes.find(inc => typeof inc === 'object' && inc.association === 'peripherals')
		const parentDeviceInclude = includes.find(inc => typeof inc === 'object' && inc.association === 'parentDevice')

		expect(peripheralsInclude).toBeDefined()
		expect(peripheralsInclude?.separate).toBe(true)
		expect(peripheralsInclude?.attributes).toEqual(
			expect.arrayContaining(['id', 'serial', 'activo', 'categoryId', 'statusId', 'parentDeviceId'])
		)

		expect(parentDeviceInclude).toBeDefined()
		expect(parentDeviceInclude?.separate).toBeUndefined()
		expect(parentDeviceInclude?.attributes).toEqual(['id', 'serial', 'activo', 'categoryId', 'statusId'])

		expect(result.order).toEqual([['location', 'site', 'city', 'name', 'asc']])
	})
})

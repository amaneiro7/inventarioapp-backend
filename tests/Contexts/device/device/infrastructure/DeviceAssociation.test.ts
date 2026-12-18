import { randomUUID } from 'node:crypto'
import { type IncludeOptions, Op } from 'sequelize'
import { DeviceAssociation } from '../../../../../src/Contexts/Device/Device/infrastructure/sequelize/DeviceAssociation'
import { Criteria } from '../../../../../src/Contexts/Shared/domain/criteria/Criteria'
import { InvalidArgumentError } from '../../../../../src/Contexts/Shared/domain/errors/ApiError'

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

	it('should parameterize ipAddress filter with CAST to TEXT and Op.iLike on computer include', () => {
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)
		const rawPattern = "192.168.1' OR '1'='1"
		const result = new DeviceAssociation().convertFilterLocation(criteria, {
			where: {
				ipAddress: {
					[Op.iLike]: rawPattern
				}
			}
		})

		const includes = result.include as IncludeOptions[]
		const computerInclude = includes.find(inc => typeof inc === 'object' && inc.association === 'computer')

		expect(computerInclude?.where).toBeDefined()
		const computerWhere = computerInclude?.where as Record<symbol, unknown[]>
		const andConditions = computerWhere[Op.and]
		expect(Array.isArray(andConditions)).toBe(true)
		expect(andConditions).toHaveLength(1)

		const whereCondition = andConditions[0] as {
			attribute: { type: string; val: { col: string } }
			logic: Record<symbol, string>
		}
		expect(whereCondition.attribute.type).toBe('TEXT')
		expect(whereCondition.attribute.val.col).toBe('computer.ip_address')
		expect(whereCondition.logic[Op.iLike]).toBe(`%${rawPattern}%`)
	})

	it('should validate unidadId as UUID and throw InvalidArgumentError for invalid values', () => {
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)
		const association = new DeviceAssociation()

		expect(() =>
			association.convertFilterLocation(criteria, {
				where: {
					unidadId: {
						[Op.eq]: "invalid-unidad' OR 1=1--"
					}
				}
			})
		).toThrow(InvalidArgumentError)

		const validUnidadId = randomUUID()
		const validResult = association.convertFilterLocation(criteria, {
			where: {
				unidadId: {
					[Op.eq]: validUnidadId
				}
			}
		})

		const includes = validResult.include as IncludeOptions[]
		const employeeInclude = includes.find(inc => typeof inc === 'object' && inc.association === 'employee')
		const employeeIncludes = employeeInclude?.include as IncludeOptions[]
		const unidadInclude = employeeIncludes.find(inc => typeof inc === 'object' && inc.association === 'unidad')

		expect(employeeInclude?.required).toBe(true)
		const unidadWhere = unidadInclude?.where as { id: Record<symbol, { val: string }> }
		expect(unidadWhere.id[Op.in].val).toContain(validUnidadId)
	})

	it('should filter memoryRamTypeId across both modelComputer and modelLaptop via root Op.and', () => {
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)
		const ramTypeId = randomUUID()
		const result = new DeviceAssociation().convertFilterLocation(criteria, {
			where: {
				memoryRamTypeId: ramTypeId
			}
		})

		const rootWhere = result.where as Record<string | symbol, unknown>
		expect(rootWhere.memoryRamTypeId).toBeUndefined()

		const andConditions = rootWhere[Op.and] as Array<Record<symbol, unknown[]>>
		expect(andConditions).toHaveLength(1)
		expect(andConditions[0][Op.or]).toEqual([
			{ '$model.modelComputer.memory_ram_type_id$': ramTypeId },
			{ '$model.modelLaptop.memory_ram_type_id$': ramTypeId }
		])
	})
})

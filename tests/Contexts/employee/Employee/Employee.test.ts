import { randomUUID } from 'node:crypto'
import { Employee } from '../../../../src/Contexts/employee/Employee/domain/entity/Employee'
import { EmployeeTypesEnum } from '../../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeType'
import { Nationalities } from '../../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeNationality'
import { EmployeeCreatedDomainEvent } from '../../../../src/Contexts/employee/Employee/domain/event/EmployeeCreatedDomainEvent'
import { EmployeeTerminatedDomainEvent } from '../../../../src/Contexts/employee/Employee/domain/event/EmployeeTerminatedDomainEvent'
import { EmployeeReactivatedDomainEvent } from '../../../../src/Contexts/employee/Employee/domain/event/EmployeeReactivatedDomainEvent'
import { EmployeeTypeChangedDomainEvent } from '../../../../src/Contexts/employee/Employee/domain/event/EmployeeTypeChangedDomainEvent'
import { EmployeeRemovedDomainEvent } from '../../../../src/Contexts/employee/Employee/domain/event/EmployeeRemovedDomainEvent'
import { InvalidArgumentError } from '../../../../src/Contexts/Shared/domain/errors/ApiError'
import { type EmployeeParams } from '../../../../src/Contexts/employee/Employee/domain/entity/Employee.dto'

const buildRegularParams = (overrides: Partial<EmployeeParams> = {}): EmployeeParams => ({
	userName: 'aperez',
	type: EmployeeTypesEnum.REGULAR,
	name: 'Ana',
	lastName: 'Perez',
	email: 'ana.perez@bnc.com',
	isStillWorking: true,
	employeeCode: 1025,
	nationality: Nationalities.V,
	cedula: 18500123,
	locationId: randomUUID(),
	unidadId: randomUUID(),
	cargoId: randomUUID(),
	extension: [],
	phone: [],
	...overrides
})

describe('Employee Domain Entity', () => {
	const allowedDomains = ['bnc.com']

	it('should create a REGULAR employee and record EmployeeCreatedDomainEvent', () => {
		const params = buildRegularParams()
		const employee = Employee.create(params, allowedDomains)

		expect(employee.idValue).toBeDefined()
		expect(employee.userNameValue).toBe('aperez')
		expect(employee.typeValue).toBe(EmployeeTypesEnum.REGULAR)
		expect(employee.isStillWorkingValue).toBe(true)

		const events = employee.pullDomainEvents()
		expect(events).toHaveLength(1)
		expect(events[0]).toBeInstanceOf(EmployeeCreatedDomainEvent)
	})

	it('should create a GENERIC employee without personal fields, unidad or cargo', () => {
		const params = buildRegularParams({
			userName: 'cajero01',
			type: EmployeeTypesEnum.GENERIC,
			name: null,
			lastName: null,
			email: null,
			employeeCode: null,
			nationality: null,
			cedula: null,
			unidadId: null,
			cargoId: null
		})

		const employee = Employee.create(params, allowedDomains)
		expect(employee.typeValue).toBe(EmployeeTypesEnum.GENERIC)
		expect(employee.cedulaValue).toBeNull()
	})

	it('should reject creating a SERVICE employee directly', () => {
		expect(() => Employee.create(buildRegularParams({ type: EmployeeTypesEnum.SERVICE }), allowedDomains)).toThrow(
			InvalidArgumentError
		)
	})

	it('should enforce hierarchy and cargo rules by employee type', () => {
		expect(() => Employee.create(buildRegularParams({ unidadId: null }), allowedDomains)).toThrow(
			InvalidArgumentError
		)
		expect(() => Employee.create(buildRegularParams({ cargoId: null }), allowedDomains)).toThrow(
			InvalidArgumentError
		)
		expect(() =>
			Employee.create(
				buildRegularParams({
					type: EmployeeTypesEnum.GENERIC,
					name: null,
					lastName: null,
					email: null,
					employeeCode: null,
					nationality: null,
					cedula: null,
					cargoId: null,
					unidadId: randomUUID()
				}),
				allowedDomains
			)
		).toThrow(InvalidArgumentError)
	})

	it('should transition between active, service, and terminated states recording events', () => {
		const employee = Employee.create(buildRegularParams(), allowedDomains)
		employee.pullDomainEvents()

		employee.markAsServiceUser()
		expect(employee.typeValue).toBe(EmployeeTypesEnum.SERVICE)

		employee.unmarkAsServiceUser()
		expect(employee.typeValue).toBe(EmployeeTypesEnum.REGULAR)

		employee.markAsTerminated()
		expect(employee.isStillWorkingValue).toBe(false)

		employee.markAsActive()
		expect(employee.isStillWorkingValue).toBe(true)

		employee.delete()

		const events = employee.pullDomainEvents()
		expect(events.some(e => e instanceof EmployeeTypeChangedDomainEvent)).toBe(true)
		expect(events.some(e => e instanceof EmployeeTerminatedDomainEvent)).toBe(true)
		expect(events.some(e => e instanceof EmployeeReactivatedDomainEvent)).toBe(true)
		expect(events.some(e => e instanceof EmployeeRemovedDomainEvent)).toBe(true)
	})
})

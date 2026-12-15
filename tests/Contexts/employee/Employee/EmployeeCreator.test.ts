import { randomUUID } from 'node:crypto'
import { EmployeeCreator } from '../../../../src/Contexts/employee/Employee/application/EmployeeCreator'
import { EmployeeTypesEnum } from '../../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeType'
import { Nationalities } from '../../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeNationality'
import { EmployeeAlreadyExistError } from '../../../../src/Contexts/employee/Employee/domain/Errors/EmployeeAlreadyExistError'
import { type EmployeeRepository } from '../../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type LocationRepository } from '../../../../src/Contexts/Location/Location/domain/repository/LocationRepository'
import { type UnidadRepository } from '../../../../src/Contexts/employee/Unidad/domain/repository/UnidadRepository'
import { type CargoRepository } from '../../../../src/Contexts/employee/Cargo/domain/repository/CargoRepository'
import { type SettingsFinder } from '../../../../src/Contexts/AppSettings/application/SettingsFinder'
import { type EventBus } from '../../../../src/Contexts/Shared/domain/event/EventBus'
import { type EmployeeParams } from '../../../../src/Contexts/employee/Employee/domain/entity/Employee.dto'

describe('EmployeeCreator', () => {
	let creator: EmployeeCreator
	let employeeRepository: jest.Mocked<EmployeeRepository>
	let locationRepository: jest.Mocked<LocationRepository>
	let unidadRepository: jest.Mocked<UnidadRepository>
	let cargoRepository: jest.Mocked<CargoRepository>
	let settingsFinder: jest.Mocked<SettingsFinder>
	let eventBus: jest.Mocked<EventBus>

	const validParams: EmployeeParams = {
		userName: 'jperez',
		type: EmployeeTypesEnum.REGULAR,
		name: 'Juan',
		lastName: 'Perez',
		email: 'juan.perez@bnc.com',
		isStillWorking: true,
		employeeCode: 2048,
		nationality: Nationalities.V,
		cedula: 19234567,
		locationId: randomUUID(),
		unidadId: randomUUID(),
		cargoId: randomUUID(),
		extension: [],
		phone: []
	}

	beforeEach(() => {
		employeeRepository = {
			save: jest.fn(),
			searchByQuery: jest.fn().mockResolvedValue(null),
			findById: jest.fn(),
			findByIds: jest.fn()
		} as unknown as jest.Mocked<EmployeeRepository>
		locationRepository = {
			findById: jest.fn().mockResolvedValue({ id: validParams.locationId })
		} as unknown as jest.Mocked<LocationRepository>
		unidadRepository = {
			findById: jest.fn().mockResolvedValue({ id: validParams.unidadId }),
			findByIds: jest.fn().mockImplementation(async (ids: string[]) => ids.map(id => ({ id })))
		} as unknown as jest.Mocked<UnidadRepository>
		cargoRepository = {
			findById: jest.fn().mockResolvedValue({ id: validParams.cargoId }),
			findByIds: jest.fn().mockImplementation(async (ids: string[]) => ids.map(id => ({ id })))
		} as unknown as jest.Mocked<CargoRepository>
		settingsFinder = {
			findAsJson: jest.fn().mockResolvedValue(['bnc.com'])
		} as unknown as jest.Mocked<SettingsFinder>
		eventBus = { publish: jest.fn(), addSubscribers: jest.fn() } as unknown as jest.Mocked<EventBus>

		creator = new EmployeeCreator({
			employeeRepository,
			locationRepository,
			unidadRepository,
			cargoRepository,
			settingsFinder,
			eventBus
		})
	})

	it('should create an employee, save it, and publish domain events', async () => {
		await creator.run({ params: validParams })

		expect(employeeRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({
				userName: 'jperez',
				email: 'juan.perez@bnc.com',
				cedula: 19234567
			})
		)
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
	})

	it('should reject creation if userName is already registered as active', async () => {
		employeeRepository.searchByQuery.mockResolvedValueOnce({ id: randomUUID() } as never)

		await expect(creator.run({ params: validParams })).rejects.toThrow(EmployeeAlreadyExistError)
		expect(employeeRepository.save).not.toHaveBeenCalled()
	})

	it('should reject creation if unidad does not exist', async () => {
		unidadRepository.findByIds.mockResolvedValue([])

		await expect(creator.run({ params: validParams })).rejects.toThrow()
		expect(employeeRepository.save).not.toHaveBeenCalled()
	})
})

import { randomUUID } from 'node:crypto'
import { DeviceCreator } from '../../../../../src/Contexts/Device/Device/application/DeviceCreator'
import { DeviceRepository } from '../../../../../src/Contexts/Device/Device/domain/repository/DeviceRepository'
import { StatusRepository } from '../../../../../src/Contexts/Device/Status/domain/repository/StatusRepository'
import { ModelSeriesRepository } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import { EmployeeRepository } from '../../../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { LocationRepository } from '../../../../../src/Contexts/Location/Location/domain/repository/LocationRepository'
import { EventBus } from '../../../../../src/Contexts/Shared/domain/event/EventBus'
import { DeviceAlreadyExistError } from '../../../../../src/Contexts/Device/Device/domain/errors/DeviceAlreadyExistError'
import { DeviceDoesNotExistError } from '../../../../../src/Contexts/Device/Device/domain/errors/DeviceDoesNotExistError'
import { ParentDeviceDoesNotExistError } from '../../../../../src/Contexts/Device/Device/domain/errors/ParentDeviceDoesNotExistError'
import { InvalidArgumentError } from '../../../../../src/Contexts/Shared/domain/errors/ApiError'
import { StatusOptions } from '../../../../../src/Contexts/Device/Status/domain/StatusOptions'
import { TypeOfSiteList } from '../../../../../src/Contexts/Location/TypeOfSite/domain/TypeOfSiteList'
import { CategoryValues } from '../../../../../src/Contexts/Category/Category/domain/CategoryOptions'
import { DeviceDto, DeviceParams } from '../../../../../src/Contexts/Device/Device/domain/dto/Device.dto'
import { DeviceUpdatedDomainEvent } from '../../../../../src/Contexts/Device/Device/domain/event/DeviceUpdatedDomainEvent'
import { ProcessorRepository } from '../../../../../src/Contexts/Features/Processor/domain/repository/ProcessorRepository'
import { HardDriveCapacityRepository } from '../../../../../src/Contexts/Features/HardDrive/HardDriveCapacity/domain/repository/HardDriveCapacityRepository'
import { HardDriveTypeRepository } from '../../../../../src/Contexts/Features/HardDrive/HardDriveType/domain/repository/HardDriveTypeRepository'
import { OperatingSystemRepository } from '../../../../../src/Contexts/Features/OperatingSystem/OperatingSystem/domain/repository/OperatingSystemRepository'
import { OperatingSystemArqRepository } from '../../../../../src/Contexts/Features/OperatingSystem/OperatingSystemArq/domain/repository/OperatingSystemArqRepository'
import { JwtPayloadUser } from '../../../../../src/Contexts/Auth/domain/service/GenerateToken'

describe('DeviceCreator', () => {
	let deviceCreator: DeviceCreator

	// Mocks de Repositorios
	const mockDeviceRepository = {
		save: jest.fn(),
		searchBySerialAndBrand: jest.fn(),
		searchByActivo: jest.fn(),
		searchByComputerName: jest.fn(),
		findById: jest.fn(),
		findByIds: jest.fn(),
		findByParentDeviceId: jest.fn()
	} as unknown as DeviceRepository

	const mockStatusRepository = {
		findById: jest.fn()
	} as unknown as StatusRepository

	const mockModelSeriesRepository = {
		findById: jest.fn(),
		searchByModelSeriesIdAndBrandIdAndCategoryId: jest.fn()
	} as unknown as ModelSeriesRepository

	const mockEmployeeRepository = {
		findById: jest.fn(),
		findByIds: jest.fn()
	} as unknown as EmployeeRepository

	const mockLocationRepository = {
		findById: jest.fn()
	} as unknown as LocationRepository

	const mockEventBus = {
		publish: jest.fn()
	} as unknown as EventBus

	// Mocks adicionales para DeviceFactory
	const mockFindByIds = jest.fn(async (ids: string[]) => ids.map(id => ({ id })))
	const mockFindById = jest.fn(async (id: string) => ({ id }))
	const mockProcessorRepo = { findById: mockFindById, findByIds: mockFindByIds } as unknown as ProcessorRepository
	const mockHddCapRepo = {
		findById: mockFindById,
		findByIds: mockFindByIds
	} as unknown as HardDriveCapacityRepository
	const mockHddTypeRepo = { findById: mockFindById, findByIds: mockFindByIds } as unknown as HardDriveTypeRepository
	const mockOsRepo = { findById: mockFindById, findByIds: mockFindByIds } as unknown as OperatingSystemRepository
	const mockOsArqRepo = {
		findById: mockFindById,
		findByIds: mockFindByIds
	} as unknown as OperatingSystemArqRepository

	// Datos Dummy
	const validUser: JwtPayloadUser = {
		sub: 'user-id',
		email: 'test@test.com',
		roleId: '1',
		cargoId: randomUUID(),
		departamentoId: randomUUID(),
		directivaId: randomUUID(),
		employeeId: randomUUID(),
		vicepresidenciaEjecutivaId: randomUUID(),
		vicepresidenciaId: randomUUID(),
		unidadId: null,
		passwordChangeAt: null,
		passwordNeverExpires: false,
		iat: 0,
		iss: 'SoporteTecnicoBNC'
	}
	const defaultBrandId = randomUUID()
	const defaultModelId = randomUUID()
	const defaultLocationId = randomUUID()
	const validParams: DeviceParams = {
		serial: 'SN123',
		activo: 'ACT123',
		statusId: StatusOptions.DISPONIBLE,
		categoryId: 'cat-id',
		brandId: defaultBrandId,
		modelId: defaultModelId,
		locationId: defaultLocationId,
		employeeId: null,
		observation: 'None',
		stockNumber: null
	}

	beforeEach(() => {
		jest.clearAllMocks()

		deviceCreator = new DeviceCreator({
			deviceRepository: mockDeviceRepository,
			statusRepository: mockStatusRepository,
			modelSeriesRepository: mockModelSeriesRepository,
			employeeRepository: mockEmployeeRepository,
			locationRepository: mockLocationRepository,
			eventBus: mockEventBus,
			processorRepository: mockProcessorRepo,
			hardDriveCapacityRepository: mockHddCapRepo,
			hardDriveTypeRepository: mockHddTypeRepo,
			operatingSystemRepository: mockOsRepo,
			operatingSystemArqRepository: mockOsArqRepo
		})

		// Setup default successful responses
		;(mockDeviceRepository.searchBySerialAndBrand as jest.Mock).mockResolvedValue(null)
		;(mockDeviceRepository.searchByActivo as jest.Mock).mockResolvedValue(null)
		;(mockStatusRepository.findById as jest.Mock).mockResolvedValue({ id: StatusOptions.DISPONIBLE })
		;(mockEmployeeRepository.findById as jest.Mock).mockResolvedValue(null) // No employee needed for DISPONIBLE
		;(mockEmployeeRepository.findByIds as jest.Mock).mockImplementation(async (ids: string[]) =>
			ids.map(id => ({ id }))
		)
		;(mockLocationRepository.findById as jest.Mock).mockResolvedValue({
			id: validParams.locationId,
			typeOfSiteId: TypeOfSiteList.AGENCIA
		})
		;(mockModelSeriesRepository.findById as jest.Mock).mockResolvedValue({
			id: validParams.modelId,
			generic: false,
			brandId: validParams.brandId,
			categoryId: validParams.categoryId
		})
	})

	describe('Business Rules Validation', () => {
		it('should create a device successfully when all rules are met', async () => {
			await deviceCreator.run({ params: validParams, user: validUser })

			expect(mockDeviceRepository.save).toHaveBeenCalled()
			expect(mockEventBus.publish).toHaveBeenCalled()
		})

		it('should throw InvalidArgumentError if user is not provided', async () => {
			await expect(deviceCreator.run({ params: validParams, user: undefined })).rejects.toThrow(
				InvalidArgumentError
			)
		})

		// --- Unicidad ---

		it('should throw DeviceAlreadyExistError if serial already exists for the brand', async () => {
			;(mockDeviceRepository.searchBySerialAndBrand as jest.Mock).mockResolvedValue({ id: 'existing-id' })

			await expect(deviceCreator.run({ params: validParams, user: validUser })).rejects.toThrow(
				DeviceAlreadyExistError
			)
		})

		it('should throw DeviceAlreadyExistError if activo already exists', async () => {
			;(mockDeviceRepository.searchByActivo as jest.Mock).mockResolvedValue({ id: 'existing-id' })

			await expect(deviceCreator.run({ params: validParams, user: validUser })).rejects.toThrow(
				DeviceAlreadyExistError
			)
		})

		// --- Consistencia: Serial vs Genérico ---

		it('should throw InvalidArgumentError if model is NOT generic and serial is missing', async () => {
			;(mockModelSeriesRepository.findById as jest.Mock).mockResolvedValue({
				generic: false,
				brandId: validParams.brandId,
				categoryId: validParams.categoryId
			})
			const params = { ...validParams, serial: null }

			await expect(deviceCreator.run({ params, user: validUser })).rejects.toThrow(
				'El serial es obligatorio para modelos no genéricos'
			)
		})

		it('should allow missing serial if model IS generic', async () => {
			;(mockModelSeriesRepository.findById as jest.Mock).mockResolvedValue({
				generic: true,
				brandId: validParams.brandId,
				categoryId: validParams.categoryId
			})
			const params = { ...validParams, serial: null }

			await deviceCreator.run({ params, user: validUser })
			expect(mockDeviceRepository.save).toHaveBeenCalled()
		})

		// --- Consistencia: Ubicación vs Estatus ---

		it('should throw InvalidArgumentError if device is IN USE but location is ALMACEN', async () => {
			const empId = randomUUID()
			;(mockStatusRepository.findById as jest.Mock).mockResolvedValue({ id: StatusOptions.INUSE })
			;(mockLocationRepository.findById as jest.Mock).mockResolvedValue({
				id: validParams.locationId,
				typeOfSiteId: TypeOfSiteList.ALMACEN
			})
			// Mock employee existence for INUSE status
			;(mockEmployeeRepository.findById as jest.Mock).mockResolvedValue({ id: empId })

			const params = { ...validParams, statusId: StatusOptions.INUSE, employeeId: empId }

			await expect(deviceCreator.run({ params, user: validUser })).rejects.toThrow(
				'Un dispositivo en uso no puede estar ubicado en un almacén'
			)
		})

		it('should throw InvalidArgumentError if device is IN ALMACEN but location is NOT ALMACEN', async () => {
			;(mockStatusRepository.findById as jest.Mock).mockResolvedValue({ id: StatusOptions.INALMACEN })
			;(mockLocationRepository.findById as jest.Mock).mockResolvedValue({
				id: validParams.locationId,
				typeOfSiteId: TypeOfSiteList.AGENCIA
			})

			const params = { ...validParams, statusId: StatusOptions.INALMACEN, stockNumber: 'STOCK-1' }

			await expect(deviceCreator.run({ params, user: validUser })).rejects.toThrow(
				'Un dispositivo con estatus "En Almacén" solo puede estar ubicado en un almacén.'
			)
		})

		it('should throw InvalidArgumentError if device is DESINCORPORADO but has a location', async () => {
			;(mockStatusRepository.findById as jest.Mock).mockResolvedValue({ id: StatusOptions.DESINCORPORADO })
			;(mockLocationRepository.findById as jest.Mock).mockResolvedValue({
				id: validParams.locationId,
				typeOfSiteId: TypeOfSiteList.ALMACEN
			})

			const params = {
				...validParams,
				statusId: StatusOptions.DESINCORPORADO,
				locationId: validParams.locationId,
				stockNumber: 'STOCK-1'
			}

			await expect(deviceCreator.run({ params, user: validUser })).rejects.toThrow(
				'Un dispositivo desincorporado no puede tener una ubicación asignada'
			)
		})

		// --- Consistencia: Empleado vs Estatus ---

		it('should throw InvalidArgumentError if device is IN USE (Prestamo) but has NO employee', async () => {
			;(mockStatusRepository.findById as jest.Mock).mockResolvedValue({ id: StatusOptions.PRESTAMO })
			;(mockLocationRepository.findById as jest.Mock).mockResolvedValue({
				id: 'loc-id',
				typeOfSiteId: TypeOfSiteList.TORRE
			})

			const params = { ...validParams, statusId: StatusOptions.PRESTAMO, employeeId: null }

			//debe estar asignado a un empleado/
			await expect(deviceCreator.run({ params, user: validUser })).rejects.toThrow()
		})

		it('should throw InvalidArgumentError if device is DISPONIBLE but HAS an employee', async () => {
			const empId = randomUUID()
			;(mockStatusRepository.findById as jest.Mock).mockResolvedValue({ id: StatusOptions.DISPONIBLE })
			;(mockEmployeeRepository.findById as jest.Mock).mockResolvedValue({ id: empId })

			const params = { ...validParams, statusId: StatusOptions.DISPONIBLE, employeeId: empId }

			await expect(deviceCreator.run({ params, user: validUser })).rejects.toThrow(
				/no puede tener un empleado asignado/
			)
		})

		it('should throw InvalidArgumentError if device is IN ALMACEN but HAS an employee', async () => {
			const empId = randomUUID()
			;(mockStatusRepository.findById as jest.Mock).mockResolvedValue({ id: StatusOptions.INALMACEN })
			;(mockLocationRepository.findById as jest.Mock).mockResolvedValue({
				id: validParams.locationId,
				typeOfSiteId: TypeOfSiteList.ALMACEN
			})
			;(mockEmployeeRepository.findById as jest.Mock).mockResolvedValue({ id: empId })

			const params = {
				...validParams,
				statusId: StatusOptions.INALMACEN,
				employeeId: empId,
				stockNumber: 'STOCK-1'
			}

			await expect(deviceCreator.run({ params, user: validUser })).rejects.toThrow(
				'Un dispositivo en almacén o desincorporado no puede tener un empleado asignado'
			)
		})

		// --- Consistencia: Stock Number ---

		it('should throw InvalidArgumentError if stockNumber is present but status is NOT ALMACEN', async () => {
			;(mockStatusRepository.findById as jest.Mock).mockResolvedValue({ id: StatusOptions.DISPONIBLE })

			const params = { ...validParams, statusId: StatusOptions.DISPONIBLE, stockNumber: 'STOCK-123' }

			await expect(deviceCreator.run({ params, user: validUser })).rejects.toThrow(
				'Un dispositivo solo puede tener número de stock si está en almacén o por desincorporar'
			)
		})
	})

	describe('Parent device & peripheralIds assignment', () => {
		const pcBrandId = randomUUID()
		const pcModelId = randomUUID()
		const validComputerParams = (overrides: Record<string, unknown> = {}): DeviceParams =>
			({
				...validParams,
				categoryId: CategoryValues.COMPUTADORAS,
				statusId: StatusOptions.INUSE,
				employeeId: randomUUID(),
				locationId: randomUUID(),
				brandId: pcBrandId,
				modelId: pcModelId,
				computerName: 'PC-CORP-100',
				processorId: randomUUID(),
				memoryRam: [8, 8],
				hardDriveCapacityId: randomUUID(),
				hardDriveTypeId: randomUUID(),
				operatingSystemId: randomUUID(),
				operatingSystemArqId: randomUUID(),
				macAddress: 'AA:BB:CC:DD:EE:01',
				ipAddress: '192.168.1.50',
				...overrides
			}) as unknown as DeviceParams

		const makePeripheralDto = (overrides: Record<string, unknown> = {}): DeviceDto =>
			({
				id: randomUUID(),
				serial: `PER-${randomUUID().slice(0, 6).toUpperCase()}`,
				activo: `ACTP-${randomUUID().slice(0, 6).toUpperCase()}`,
				statusId: StatusOptions.INALMACEN,
				categoryId: CategoryValues.MONITORES,
				brandId: randomUUID(),
				modelId: randomUUID(),
				employeeId: null,
				locationId: randomUUID(),
				observation: '',
				stockNumber: 'STK-99',
				parentDeviceId: null,
				...overrides
			}) as unknown as DeviceDto

		beforeEach(() => {
			;(mockDeviceRepository.searchByComputerName as jest.Mock).mockResolvedValue(null)
			;(mockProcessorRepo.findById as jest.Mock).mockResolvedValue({ id: 'proc-1' })
			;(mockHddCapRepo.findById as jest.Mock).mockResolvedValue({ id: 'cap-1' })
			;(mockHddTypeRepo.findById as jest.Mock).mockResolvedValue({ id: 'type-1' })
			;(mockOsRepo.findById as jest.Mock).mockResolvedValue({ id: 'os-1' })
			;(mockOsArqRepo.findById as jest.Mock).mockResolvedValue({ id: 'arq-1' })
			;(mockEmployeeRepository.findById as jest.Mock).mockResolvedValue({ id: 'emp-1' })
			;(mockEmployeeRepository.findByIds as jest.Mock).mockImplementation(async (ids: string[]) =>
				ids.map(id => ({ id }))
			)
			;(mockStatusRepository.findById as jest.Mock).mockImplementation(async (id: string) => ({ id }))
			;(mockModelSeriesRepository.findById as jest.Mock).mockImplementation(async (id: string) => {
				if (id === pcModelId) {
					return {
						id,
						generic: true,
						brandId: pcBrandId,
						categoryId: CategoryValues.COMPUTADORAS
					}
				}
				return {
					id,
					generic: true,
					brandId: validParams.brandId,
					categoryId: CategoryValues.MONITORES
				}
			})
		})

		it('should throw ParentDeviceDoesNotExistError if parentDeviceId does not exist', async () => {
			;(mockDeviceRepository.findById as jest.Mock).mockResolvedValue(null)
			const params: DeviceParams = {
				...validParams,
				categoryId: CategoryValues.MONITORES,
				statusId: StatusOptions.INUSE,
				parentDeviceId: randomUUID()
			}

			await expect(deviceCreator.run({ params, user: validUser })).rejects.toThrow(ParentDeviceDoesNotExistError)
			expect(mockDeviceRepository.save).not.toHaveBeenCalled()
		})

		it('should inherit employeeId and locationId from parent computer when creating a child peripheral', async () => {
			const parentLoc = randomUUID()
			const parentEmp = randomUUID()
			const parentId = randomUUID()
			;(mockDeviceRepository.findById as jest.Mock).mockResolvedValue({
				id: parentId,
				categoryId: CategoryValues.COMPUTADORAS,
				statusId: StatusOptions.INUSE,
				employeeId: parentEmp,
				locationId: parentLoc
			})

			const params: DeviceParams = {
				...validParams,
				categoryId: CategoryValues.MONITORES,
				statusId: StatusOptions.INUSE,
				employeeId: null,
				locationId: randomUUID(), // distinta a la del padre -> debe sobrescribirse
				parentDeviceId: parentId
			}

			await deviceCreator.run({ params, user: validUser })

			expect(mockDeviceRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					parentDeviceId: parentId,
					employeeId: parentEmp,
					locationId: parentLoc
				})
			)
		})

		it('should attach peripheralIds when creating a parent PC, transitioning INALMACEN and DISPONIBLE peripherals to INUSE and clearing stockNumber', async () => {
			const pcEmp = randomUUID()
			const pcLoc = randomUUID()
			const monitorInStorage = makePeripheralDto({
				categoryId: CategoryValues.MONITORES,
				statusId: StatusOptions.INALMACEN,
				stockNumber: 'STK-MON-1',
				employeeId: null
			})
			const mouseAvailable = makePeripheralDto({
				categoryId: CategoryValues.MOUSE,
				statusId: StatusOptions.DISPONIBLE,
				stockNumber: null,
				employeeId: null
			})

			;(mockDeviceRepository.findByIds as jest.Mock).mockResolvedValue([monitorInStorage, mouseAvailable])

			const params = validComputerParams({
				employeeId: pcEmp,
				locationId: pcLoc,
				peripheralIds: [monitorInStorage.id, mouseAvailable.id, monitorInStorage.id] // con duplicado
			})

			await deviceCreator.run({ params, user: validUser })

			// 1 save para PC + 2 saves para los periféricos únicos
			expect(mockDeviceRepository.save).toHaveBeenCalledTimes(3)
			const savedCalls = (mockDeviceRepository.save as jest.Mock).mock.calls.map(c => c[0])
			const savedParent = savedCalls[0]
			expect(savedParent.categoryId).toBe(CategoryValues.COMPUTADORAS)

			expect(savedCalls[1]).toEqual(
				expect.objectContaining({
					id: monitorInStorage.id,
					parentDeviceId: savedParent.id,
					employeeId: pcEmp,
					locationId: pcLoc,
					statusId: StatusOptions.INUSE,
					stockNumber: null
				})
			)
			expect(savedCalls[2]).toEqual(
				expect.objectContaining({
					id: mouseAvailable.id,
					parentDeviceId: savedParent.id,
					employeeId: pcEmp,
					locationId: pcLoc,
					statusId: StatusOptions.INUSE,
					stockNumber: null
				})
			)

			const publishedEvents = (mockEventBus.publish as jest.Mock).mock.calls.flat(2)
			const childUpdateEvents = publishedEvents.filter(ev => ev instanceof DeviceUpdatedDomainEvent)
			expect(childUpdateEvents).toHaveLength(2)
			expect(childUpdateEvents.every(ev => ev.userId === validUser.sub)).toBe(true)
		})

		it('should reject attaching peripheralIds to a non-computer or inactive PC without saving anything', async () => {
			await expect(
				deviceCreator.run({
					params: {
						...validParams,
						categoryId: CategoryValues.MONITORES,
						statusId: StatusOptions.DISPONIBLE,
						peripheralIds: [randomUUID()]
					},
					user: validUser
				})
			).rejects.toThrow('Solo una computadora, laptop, servidor o all-in-one puede tener periféricos asignados.')

			const almacenLocId = randomUUID()
			;(mockLocationRepository.findById as jest.Mock).mockResolvedValue({
				id: almacenLocId,
				typeOfSiteId: TypeOfSiteList.ALMACEN
			})
			await expect(
				deviceCreator.run({
					params: validComputerParams({
						statusId: StatusOptions.INALMACEN,
						employeeId: null,
						locationId: almacenLocId,
						stockNumber: 'STK-PC-1',
						computerName: null,
						hardDriveCapacityId: null,
						hardDriveTypeId: null,
						operatingSystemId: null,
						operatingSystemArqId: null,
						ipAddress: null,
						peripheralIds: [randomUUID()]
					}),
					user: validUser
				})
			).rejects.toThrow(
				'No se pueden asignar periféricos a un equipo en almacén, por desincorporar o desincorporado.'
			)

			expect(mockDeviceRepository.save).not.toHaveBeenCalled()
		})

		it('should reject missing, computer, disallowed category or desincorporado peripherals in peripheralIds before saving parent', async () => {
			const missingId = randomUUID()
			;(mockDeviceRepository.findByIds as jest.Mock).mockResolvedValue([])

			await expect(
				deviceCreator.run({
					params: validComputerParams({ peripheralIds: [missingId] }),
					user: validUser
				})
			).rejects.toThrow(DeviceDoesNotExistError)

			const otherComputer = makePeripheralDto({
				categoryId: CategoryValues.LAPTOPS,
				statusId: StatusOptions.INUSE
			})
			;(mockDeviceRepository.findByIds as jest.Mock).mockResolvedValue([otherComputer])

			await expect(
				deviceCreator.run({
					params: validComputerParams({ peripheralIds: [otherComputer.id] }),
					user: validUser
				})
			).rejects.toThrow('Una computadora no puede estar asignada como periférico de otro equipo.')

			const desincorporadoMonitor = makePeripheralDto({
				categoryId: CategoryValues.MONITORES,
				statusId: StatusOptions.DESINCORPORADO,
				locationId: null,
				stockNumber: null
			})
			;(mockDeviceRepository.findByIds as jest.Mock).mockResolvedValue([desincorporadoMonitor])

			await expect(
				deviceCreator.run({
					params: validComputerParams({ peripheralIds: [desincorporadoMonitor.id] }),
					user: validUser
				})
			).rejects.toThrow('No se puede asignar un periférico que está por desincorporar o desincorporado.')

			expect(mockDeviceRepository.save).not.toHaveBeenCalled()
		})
	})
})

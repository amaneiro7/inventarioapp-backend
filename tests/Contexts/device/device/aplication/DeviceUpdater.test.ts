import { randomUUID } from 'node:crypto'
import { DeviceUpdater } from '../../../../../src/Contexts/Device/Device/application/DeviceUpdater'
import { DeviceUpdatedDomainEvent } from '../../../../../src/Contexts/Device/Device/domain/event/DeviceUpdatedDomainEvent'
import { DeviceDoesNotExistError } from '../../../../../src/Contexts/Device/Device/domain/errors/DeviceDoesNotExistError'
import { ParentDeviceDoesNotExistError } from '../../../../../src/Contexts/Device/Device/domain/errors/ParentDeviceDoesNotExistError'
import { StatusOptions } from '../../../../../src/Contexts/Device/Status/domain/StatusOptions'
import { TypeOfSiteList } from '../../../../../src/Contexts/Location/TypeOfSite/domain/TypeOfSiteList'
import { CategoryValues } from '../../../../../src/Contexts/Category/Category/domain/CategoryOptions'
import { InvalidArgumentError } from '../../../../../src/Contexts/Shared/domain/errors/ApiError'
import { type DeviceRepository } from '../../../../../src/Contexts/Device/Device/domain/repository/DeviceRepository'
import { type StatusRepository } from '../../../../../src/Contexts/Device/Status/domain/repository/StatusRepository'
import { type ModelSeriesRepository } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import { type EmployeeRepository } from '../../../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type LocationRepository } from '../../../../../src/Contexts/Location/Location/domain/repository/LocationRepository'
import { type ProcessorRepository } from '../../../../../src/Contexts/Features/Processor/domain/repository/ProcessorRepository'
import { type HardDriveCapacityRepository } from '../../../../../src/Contexts/Features/HardDrive/HardDriveCapacity/domain/repository/HardDriveCapacityRepository'
import { type HardDriveTypeRepository } from '../../../../../src/Contexts/Features/HardDrive/HardDriveType/domain/repository/HardDriveTypeRepository'
import { type OperatingSystemRepository } from '../../../../../src/Contexts/Features/OperatingSystem/OperatingSystem/domain/repository/OperatingSystemRepository'
import { type OperatingSystemArqRepository } from '../../../../../src/Contexts/Features/OperatingSystem/OperatingSystemArq/domain/repository/OperatingSystemArqRepository'
import { type EventBus } from '../../../../../src/Contexts/Shared/domain/event/EventBus'
import { type JwtPayloadUser } from '../../../../../src/Contexts/Auth/domain/service/GenerateToken'
import { type DeviceDto } from '../../../../../src/Contexts/Device/Device/domain/dto/Device.dto'

const makeDeviceDto = (overrides: Record<string, unknown> = {}): DeviceDto =>
	({
		id: randomUUID(),
		serial: `SN-${randomUUID().slice(0, 6).toUpperCase()}`,
		activo: `ACT-${randomUUID().slice(0, 6).toUpperCase()}`,
		statusId: StatusOptions.INUSE,
		categoryId: CategoryValues.MONITORES,
		brandId: randomUUID(),
		modelId: randomUUID(),
		employeeId: null,
		locationId: randomUUID(),
		observation: '',
		stockNumber: null,
		parentDeviceId: null,
		...overrides
	}) as unknown as DeviceDto

describe('DeviceUpdater', () => {
	let updater: DeviceUpdater

	const mockDeviceRepository = {
		findById: jest.fn(),
		findByIds: jest.fn(),
		findByParentDeviceId: jest.fn(),
		save: jest.fn(),
		searchBySerialAndBrand: jest.fn(),
		searchByActivo: jest.fn(),
		searchByComputerName: jest.fn()
	} as unknown as DeviceRepository

	const mockStatusRepository = { findById: jest.fn() } as unknown as StatusRepository
	const mockLocationRepository = { findById: jest.fn() } as unknown as LocationRepository
	const mockEmployeeRepository = {
		findById: jest.fn(),
		findByIds: jest.fn()
	} as unknown as EmployeeRepository
	const mockModelSeriesRepository = {
		findById: jest.fn(),
		searchByModelSeriesIdAndBrandIdAndCategoryId: jest.fn()
	} as unknown as ModelSeriesRepository
	const mockProcessorRepository = { findById: jest.fn() } as unknown as ProcessorRepository
	const mockHardDriveCapacityRepository = { findById: jest.fn() } as unknown as HardDriveCapacityRepository
	const mockHardDriveTypeRepository = { findById: jest.fn() } as unknown as HardDriveTypeRepository
	const mockOperatingSystemRepository = { findById: jest.fn() } as unknown as OperatingSystemRepository
	const mockOperatingSystemArqRepository = { findById: jest.fn() } as unknown as OperatingSystemArqRepository
	const mockEventBus = { publish: jest.fn() } as unknown as EventBus

	const validUser: JwtPayloadUser = {
		sub: 'user-updater-1',
		email: 'updater@test.com',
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

	beforeEach(() => {
		jest.clearAllMocks()

		updater = new DeviceUpdater({
			deviceRepository: mockDeviceRepository,
			employeeRepository: mockEmployeeRepository,
			hardDriveCapacityRepository: mockHardDriveCapacityRepository,
			hardDriveTypeRepository: mockHardDriveTypeRepository,
			operatingSystemRepository: mockOperatingSystemRepository,
			operatingSystemArqRepository: mockOperatingSystemArqRepository,
			processorRepository: mockProcessorRepository,
			statusRepository: mockStatusRepository,
			locationRepository: mockLocationRepository,
			modelSeriesRepository: mockModelSeriesRepository,
			eventBus: mockEventBus
		})

		;(mockDeviceRepository.searchBySerialAndBrand as jest.Mock).mockResolvedValue(null)
		;(mockDeviceRepository.searchByActivo as jest.Mock).mockResolvedValue(null)
		;(mockDeviceRepository.searchByComputerName as jest.Mock).mockResolvedValue(null)
		;(mockDeviceRepository.findByParentDeviceId as jest.Mock).mockResolvedValue([])
		;(mockDeviceRepository.findByIds as jest.Mock).mockResolvedValue([])
		;(mockModelSeriesRepository.findById as jest.Mock).mockResolvedValue({ generic: true })
		;(mockLocationRepository.findById as jest.Mock).mockImplementation(async (id: string) => ({
			id,
			typeOfSiteId: TypeOfSiteList.AGENCIA
		}))
		;(mockEmployeeRepository.findById as jest.Mock).mockImplementation(async (id: string) => ({ id }))
		;(mockEmployeeRepository.findByIds as jest.Mock).mockImplementation(async (ids: string[]) =>
			ids.map(id => ({ id }))
		)
		;(mockStatusRepository.findById as jest.Mock).mockImplementation(async (id: string) => ({ id }))
	})

	it('should throw InvalidArgumentError if user is missing', async () => {
		await expect(updater.run({ id: randomUUID(), params: {} })).rejects.toThrow(InvalidArgumentError)
	})

	it('should throw DeviceDoesNotExistError when device is not found', async () => {
		;(mockDeviceRepository.findById as jest.Mock).mockResolvedValue(null)

		await expect(updater.run({ id: randomUUID(), params: {}, user: validUser })).rejects.toThrow(
			DeviceDoesNotExistError
		)
	})

	it('should do nothing when no fields change and peripheralIds is undefined', async () => {
		const pc = makeDeviceDto({
			categoryId: CategoryValues.COMPUTADORAS,
			statusId: StatusOptions.DISPONIBLE,
			observation: 'Igual'
		})
		;(mockDeviceRepository.findById as jest.Mock).mockResolvedValue(pc)

		await updater.run({ id: pc.id, params: { observation: 'Igual' }, user: validUser })

		expect(mockDeviceRepository.save).not.toHaveBeenCalled()
		expect(mockEventBus.publish).not.toHaveBeenCalled()
	})

	describe('Updating child peripheral via parentDeviceId', () => {
		it('should throw ParentDeviceDoesNotExistError if new parentDeviceId does not exist', async () => {
			const monitor = makeDeviceDto({ categoryId: CategoryValues.MONITORES, statusId: StatusOptions.INUSE })
			const missingParentId = randomUUID()
			;(mockDeviceRepository.findById as jest.Mock).mockImplementation(async (id: string) =>
				id === monitor.id ? monitor : null
			)

			await expect(
				updater.run({
					id: monitor.id,
					params: { parentDeviceId: missingParentId },
					user: validUser
				})
			).rejects.toThrow(ParentDeviceDoesNotExistError)
		})

		it('should inherit employeeId and locationId when linking peripheral to a parent PC', async () => {
			const pcLoc = randomUUID()
			const pcEmp = randomUUID()
			const pc = makeDeviceDto({
				categoryId: CategoryValues.COMPUTADORAS,
				statusId: StatusOptions.INUSE,
				employeeId: pcEmp,
				locationId: pcLoc
			})
			const monitor = makeDeviceDto({
				categoryId: CategoryValues.MONITORES,
				statusId: StatusOptions.INUSE,
				employeeId: null,
				locationId: randomUUID(),
				parentDeviceId: null
			})

			;(mockDeviceRepository.findById as jest.Mock).mockImplementation(async (id: string) =>
				id === monitor.id ? monitor : id === pc.id ? pc : null
			)

			await updater.run({
				id: monitor.id,
				params: { parentDeviceId: pc.id },
				user: validUser
			})

			expect(mockDeviceRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					id: monitor.id,
					parentDeviceId: pc.id,
					employeeId: pcEmp,
					locationId: pcLoc
				})
			)
		})

		it('should block manual employeeId or locationId changes while peripheral remains linked to parent PC', async () => {
			const pcLoc = randomUUID()
			const pcEmp = randomUUID()
			const pc = makeDeviceDto({
				categoryId: CategoryValues.COMPUTADORAS,
				statusId: StatusOptions.INUSE,
				employeeId: pcEmp,
				locationId: pcLoc
			})
			const monitor = makeDeviceDto({
				categoryId: CategoryValues.MONITORES,
				statusId: StatusOptions.INUSE,
				employeeId: pcEmp,
				locationId: pcLoc,
				parentDeviceId: pc.id
			})

			;(mockDeviceRepository.findById as jest.Mock).mockImplementation(async (id: string) =>
				id === monitor.id ? monitor : id === pc.id ? pc : null
			)

			await expect(
				updater.run({
					id: monitor.id,
					params: { employeeId: randomUUID() },
					user: validUser
				})
			).rejects.toThrow(
				'Este periférico está asignado a una computadora. Desvincúlalo primero o actualiza la computadora padre.'
			)

			await expect(
				updater.run({
					id: monitor.id,
					params: { locationId: randomUUID() },
					user: validUser
				})
			).rejects.toThrow(
				'Este periférico está asignado a una computadora. Desvincúlalo primero o actualiza la computadora padre.'
			)
		})

		it('should allow unlinking a peripheral (parentDeviceId: null) and assigning a new employee', async () => {
			const pcId = randomUUID()
			const newEmp = randomUUID()
			const monitor = makeDeviceDto({
				categoryId: CategoryValues.MONITORES,
				statusId: StatusOptions.INUSE,
				employeeId: randomUUID(),
				parentDeviceId: pcId
			})
			;(mockDeviceRepository.findById as jest.Mock).mockResolvedValue(monitor)

			await updater.run({
				id: monitor.id,
				params: { parentDeviceId: null, employeeId: newEmp },
				user: validUser
			})

			expect(mockDeviceRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					id: monitor.id,
					parentDeviceId: null,
					employeeId: newEmp
				})
			)
		})
	})

	describe('Managing peripherals from parent PC via peripheralIds & cascading updates', () => {
		it('should preserve existing peripherals when peripheralIds is undefined', async () => {
			const pcEmp = randomUUID()
			const pcLoc = randomUUID()
			const pc = makeDeviceDto({
				categoryId: CategoryValues.COMPUTADORAS,
				statusId: StatusOptions.INUSE,
				employeeId: pcEmp,
				locationId: pcLoc,
				observation: 'Vieja'
			})
			;(mockDeviceRepository.findById as jest.Mock).mockResolvedValue(pc)

			await updater.run({
				id: pc.id,
				params: { observation: 'Nueva' },
				user: validUser
			})

			expect(mockDeviceRepository.findByParentDeviceId).not.toHaveBeenCalled()
			expect(mockDeviceRepository.save).toHaveBeenCalledTimes(1)
		})

		it('should sync diff: unlink removed peripherals, keep existing untouched ones, and attach newly added ones even when PC scalar fields did not change', async () => {
			const pcEmp = randomUUID()
			const pcLoc = randomUUID()
			const pc = makeDeviceDto({
				categoryId: CategoryValues.COMPUTADORAS,
				statusId: StatusOptions.INUSE,
				employeeId: pcEmp,
				locationId: pcLoc
			})
			const keptMonitor = makeDeviceDto({
				categoryId: CategoryValues.MONITORES,
				statusId: StatusOptions.INUSE,
				employeeId: pcEmp,
				locationId: pcLoc,
				parentDeviceId: pc.id
			})
			const removedMouse = makeDeviceDto({
				categoryId: CategoryValues.MOUSE,
				statusId: StatusOptions.INUSE,
				employeeId: pcEmp,
				locationId: pcLoc,
				parentDeviceId: pc.id
			})
			const addedKeyboard = makeDeviceDto({
				categoryId: CategoryValues.KEYBOARD,
				statusId: StatusOptions.INALMACEN,
				stockNumber: 'STK-KBD-1',
				employeeId: null,
				locationId: randomUUID(),
				parentDeviceId: null
			})

			;(mockDeviceRepository.findById as jest.Mock).mockResolvedValue(pc)
			;(mockDeviceRepository.findByParentDeviceId as jest.Mock).mockResolvedValue([keptMonitor, removedMouse])
			;(mockDeviceRepository.findByIds as jest.Mock).mockResolvedValue([keptMonitor, addedKeyboard])

			await updater.run({
				id: pc.id,
				params: { peripheralIds: [keptMonitor.id, addedKeyboard.id] },
				user: validUser
			})

			// El padre no tuvo cambios propios -> solo se guardan removedMouse y addedKeyboard
			expect(mockDeviceRepository.save).toHaveBeenCalledTimes(2)
			expect(mockDeviceRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					id: removedMouse.id,
					parentDeviceId: null
				})
			)
			expect(mockDeviceRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					id: addedKeyboard.id,
					parentDeviceId: pc.id,
					employeeId: pcEmp,
					locationId: pcLoc,
					statusId: StatusOptions.INUSE,
					stockNumber: null
				})
			)

			expect(mockEventBus.publish).toHaveBeenCalledTimes(2)
			const publishedCalls = (mockEventBus.publish as jest.Mock).mock.calls.flat(2)
			expect(publishedCalls.every((ev: DeviceUpdatedDomainEvent) => ev.userId === validUser.sub)).toBe(true)
		})

		it('should reject self-reference inside peripheralIds before persisting anything', async () => {
			const pc = makeDeviceDto({
				categoryId: CategoryValues.COMPUTADORAS,
				statusId: StatusOptions.INUSE,
				employeeId: randomUUID(),
				locationId: randomUUID()
			})
			;(mockDeviceRepository.findById as jest.Mock).mockResolvedValue(pc)

			await expect(
				updater.run({
					id: pc.id,
					params: { observation: 'Cambiada', peripheralIds: [pc.id] },
					user: validUser
				})
			).rejects.toThrow('Un dispositivo no puede ser periférico de sí mismo.')

			expect(mockDeviceRepository.save).not.toHaveBeenCalled()
		})

		it('should propagate employeeId and locationId changes synchronously from PC to children BEFORE publishing parent event', async () => {
			const oldEmp = randomUUID()
			const oldLoc = randomUUID()
			const newEmp = randomUUID()
			const newLoc = randomUUID()

			const pc = makeDeviceDto({
				categoryId: CategoryValues.COMPUTADORAS,
				statusId: StatusOptions.INUSE,
				employeeId: oldEmp,
				locationId: oldLoc
			})
			const monitor = makeDeviceDto({
				categoryId: CategoryValues.MONITORES,
				statusId: StatusOptions.INUSE,
				employeeId: oldEmp,
				locationId: oldLoc,
				parentDeviceId: pc.id
			})

			;(mockDeviceRepository.findById as jest.Mock).mockResolvedValue(pc)
			;(mockDeviceRepository.findByParentDeviceId as jest.Mock).mockResolvedValue([monitor])

			const saveOrder: string[] = []
			;(mockDeviceRepository.save as jest.Mock).mockImplementation(async (dto: DeviceDto) => {
				saveOrder.push(dto.id)
			})
			const publishOrder: string[] = []
			;(mockEventBus.publish as jest.Mock).mockImplementation(async (events: DeviceUpdatedDomainEvent[]) => {
				events.forEach(e => publishOrder.push(e.aggregateId))
			})

			await updater.run({
				id: pc.id,
				params: { employeeId: newEmp, locationId: newLoc },
				user: validUser
			})

			expect(saveOrder).toEqual([pc.id, monitor.id])
			expect(publishOrder).toEqual([monitor.id, pc.id])
			expect(mockDeviceRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					id: monitor.id,
					employeeId: newEmp,
					locationId: newLoc
				})
			)
		})

		it('should automatically unlink children and clear employee when parent PC moves to INALMACEN (preserving PRESTAMO child employee)', async () => {
			const empId = randomUUID()
			const agenciaLoc = randomUUID()
			const almacenLoc = randomUUID()

			const pc = makeDeviceDto({
				categoryId: CategoryValues.COMPUTADORAS,
				statusId: StatusOptions.INUSE,
				employeeId: empId,
				locationId: agenciaLoc
			})
			const inUseMonitor = makeDeviceDto({
				categoryId: CategoryValues.MONITORES,
				statusId: StatusOptions.INUSE,
				employeeId: empId,
				locationId: agenciaLoc,
				parentDeviceId: pc.id
			})
			const prestamoMouse = makeDeviceDto({
				categoryId: CategoryValues.MOUSE,
				statusId: StatusOptions.PRESTAMO,
				employeeId: empId,
				locationId: agenciaLoc,
				parentDeviceId: pc.id
			})

			;(mockDeviceRepository.findById as jest.Mock).mockResolvedValue(pc)
			;(mockDeviceRepository.findByParentDeviceId as jest.Mock).mockResolvedValue([inUseMonitor, prestamoMouse])
			;(mockLocationRepository.findById as jest.Mock).mockImplementation(async (id: string) => ({
				id,
				typeOfSiteId: id === almacenLoc ? TypeOfSiteList.ALMACEN : TypeOfSiteList.AGENCIA
			}))

			await updater.run({
				id: pc.id,
				params: {
					statusId: StatusOptions.INALMACEN,
					employeeId: null,
					locationId: almacenLoc,
					stockNumber: 'STK-PC-1'
				},
				user: validUser
			})

			expect(mockDeviceRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					id: inUseMonitor.id,
					parentDeviceId: null,
					employeeId: null,
					locationId: agenciaLoc
				})
			)
			expect(mockDeviceRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					id: prestamoMouse.id,
					parentDeviceId: null,
					employeeId: empId,
					locationId: agenciaLoc
				})
			)
		})

		it('should block changing category from computer to non-computer while PC has peripherals unless peripheralIds is []', async () => {
			const pc = makeDeviceDto({
				categoryId: CategoryValues.COMPUTADORAS,
				statusId: StatusOptions.INUSE,
				employeeId: randomUUID(),
				locationId: randomUUID()
			})
			const childMonitor = makeDeviceDto({
				categoryId: CategoryValues.MONITORES,
				statusId: StatusOptions.INUSE,
				employeeId: pc.employeeId,
				locationId: pc.locationId,
				parentDeviceId: pc.id
			})

			;(mockDeviceRepository.findById as jest.Mock).mockResolvedValue(pc)
			;(mockDeviceRepository.findByParentDeviceId as jest.Mock).mockResolvedValue([childMonitor])

			await expect(
				updater.run({
					id: pc.id,
					params: { categoryId: CategoryValues.MONITORES },
					user: validUser
				})
			).rejects.toThrow('No se puede cambiar la categoría de un equipo mientras tenga periféricos asignados.')

			expect(mockDeviceRepository.save).not.toHaveBeenCalled()
		})
	})
})

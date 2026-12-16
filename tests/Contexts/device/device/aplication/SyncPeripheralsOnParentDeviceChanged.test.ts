import { randomUUID } from 'node:crypto'
import { SyncPeripheralsOnParentDeviceChanged } from '../../../../../src/Contexts/Device/Device/domain/event/SyncPeripheralsOnParentDeviceChanged'
import { DeviceUpdatedDomainEvent } from '../../../../../src/Contexts/Device/Device/domain/event/DeviceUpdatedDomainEvent'
import { StatusOptions } from '../../../../../src/Contexts/Device/Status/domain/StatusOptions'
import { TypeOfSiteList } from '../../../../../src/Contexts/Location/TypeOfSite/domain/TypeOfSiteList'
import { CategoryValues } from '../../../../../src/Contexts/Category/Category/domain/CategoryOptions'
import { type DeviceRepository } from '../../../../../src/Contexts/Device/Device/domain/repository/DeviceRepository'
import { type LocationRepository } from '../../../../../src/Contexts/Location/Location/domain/repository/LocationRepository'
import { type ModelSeriesRepository } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import { type EventBus } from '../../../../../src/Contexts/Shared/domain/event/EventBus'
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

describe('SyncPeripheralsOnParentDeviceChanged', () => {
	let subscriber: SyncPeripheralsOnParentDeviceChanged

	const mockDeviceRepository = {
		findByParentDeviceId: jest.fn(),
		save: jest.fn()
	} as unknown as DeviceRepository

	const mockLocationRepository = {
		findById: jest.fn()
	} as unknown as LocationRepository

	const mockModelSeriesRepository = {
		findById: jest.fn()
	} as unknown as ModelSeriesRepository

	const mockEventBus = {
		publish: jest.fn()
	} as unknown as EventBus

	beforeEach(() => {
		jest.clearAllMocks()

		subscriber = new SyncPeripheralsOnParentDeviceChanged({
			deviceRepository: mockDeviceRepository,
			locationRepository: mockLocationRepository,
			modelSeriesRepository: mockModelSeriesRepository,
			eventBus: mockEventBus
		})

		;(mockModelSeriesRepository.findById as jest.Mock).mockResolvedValue({ generic: true })
		;(mockLocationRepository.findById as jest.Mock).mockImplementation(async (id: string) => ({
			id,
			typeOfSiteId: TypeOfSiteList.AGENCIA
		}))
	})

	it('should declare subscription to DeviceUpdatedDomainEvent', () => {
		expect(subscriber.subscribedTo()).toEqual([DeviceUpdatedDomainEvent])
	})

	it('should ignore event if employeeId, locationId and statusId did not change', async () => {
		const pc = makeDeviceDto({ categoryId: CategoryValues.COMPUTADORAS })
		const event = new DeviceUpdatedDomainEvent({
			aggregateId: pc.id,
			serial: pc.serial,
			activo: pc.activo,
			changes: [{ field: 'observation', oldValue: 'A', newValue: 'B' }],
			oldEntity: pc,
			newEntity: { ...pc, observation: 'B' },
			userId: 'user-1'
		})

		await subscriber.on(event)

		expect(mockDeviceRepository.findByParentDeviceId).not.toHaveBeenCalled()
		expect(mockDeviceRepository.save).not.toHaveBeenCalled()
	})

	it('should propagate employeeId and locationId changes to all attached peripherals and preserve userId', async () => {
		const oldEmp = randomUUID()
		const oldLoc = randomUUID()
		const newEmp = randomUUID()
		const newLoc = randomUUID()

		const pcOld = makeDeviceDto({
			categoryId: CategoryValues.COMPUTADORAS,
			statusId: StatusOptions.INUSE,
			employeeId: oldEmp,
			locationId: oldLoc
		})
		const pcNew = { ...pcOld, employeeId: newEmp, locationId: newLoc }

		const monitor = makeDeviceDto({
			categoryId: CategoryValues.MONITORES,
			statusId: StatusOptions.INUSE,
			employeeId: oldEmp,
			locationId: oldLoc,
			parentDeviceId: pcOld.id
		})

		;(mockDeviceRepository.findByParentDeviceId as jest.Mock).mockResolvedValue([monitor])

		const event = new DeviceUpdatedDomainEvent({
			aggregateId: pcOld.id,
			serial: pcOld.serial,
			activo: pcOld.activo,
			changes: [
				{ field: 'employeeId', oldValue: oldEmp, newValue: newEmp },
				{ field: 'locationId', oldValue: oldLoc, newValue: newLoc }
			],
			oldEntity: pcOld,
			newEntity: pcNew,
			userId: 'admin-99'
		})

		await subscriber.on(event)

		expect(mockDeviceRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({
				id: monitor.id,
				employeeId: newEmp,
				locationId: newLoc,
				parentDeviceId: pcOld.id
			})
		)
		expect(mockEventBus.publish).toHaveBeenCalledTimes(1)
		const [publishedEvents] = (mockEventBus.publish as jest.Mock).mock.calls[0]
		expect(publishedEvents[0]).toBeInstanceOf(DeviceUpdatedDomainEvent)
		expect(publishedEvents[0].userId).toBe('admin-99')
	})

	it('should be idempotent when peripherals already match the parent state', async () => {
		const newEmp = randomUUID()
		const newLoc = randomUUID()
		const pcOld = makeDeviceDto({
			categoryId: CategoryValues.COMPUTADORAS,
			statusId: StatusOptions.INUSE,
			employeeId: randomUUID(),
			locationId: randomUUID()
		})
		const pcNew = { ...pcOld, employeeId: newEmp, locationId: newLoc }
		const alreadySyncedMonitor = makeDeviceDto({
			categoryId: CategoryValues.MONITORES,
			statusId: StatusOptions.INUSE,
			employeeId: newEmp,
			locationId: newLoc,
			parentDeviceId: pcOld.id
		})

		;(mockDeviceRepository.findByParentDeviceId as jest.Mock).mockResolvedValue([alreadySyncedMonitor])

		const event = new DeviceUpdatedDomainEvent({
			aggregateId: pcOld.id,
			serial: pcOld.serial,
			activo: pcOld.activo,
			changes: [{ field: 'employeeId', oldValue: pcOld.employeeId, newValue: newEmp }],
			oldEntity: pcOld,
			newEntity: pcNew,
			userId: 'admin-99'
		})

		await subscriber.on(event)

		expect(mockDeviceRepository.save).not.toHaveBeenCalled()
		expect(mockEventBus.publish).not.toHaveBeenCalled()
	})

	it('should unlink peripherals and keep their own location when parent transitions to INALMACEN', async () => {
		const pcLoc = randomUUID()
		const almacenLoc = randomUUID()
		const empId = randomUUID()

		const pcOld = makeDeviceDto({
			categoryId: CategoryValues.COMPUTADORAS,
			statusId: StatusOptions.INUSE,
			employeeId: empId,
			locationId: pcLoc
		})
		const pcNew = {
			...pcOld,
			statusId: StatusOptions.INALMACEN,
			employeeId: null,
			locationId: almacenLoc,
			stockNumber: 'STK-1'
		}
		const monitor = makeDeviceDto({
			categoryId: CategoryValues.MONITORES,
			statusId: StatusOptions.INUSE,
			employeeId: empId,
			locationId: pcLoc,
			parentDeviceId: pcOld.id
		})

		;(mockDeviceRepository.findByParentDeviceId as jest.Mock).mockResolvedValue([monitor])

		const event = new DeviceUpdatedDomainEvent({
			aggregateId: pcOld.id,
			serial: pcOld.serial,
			activo: pcOld.activo,
			changes: [{ field: 'statusId', oldValue: StatusOptions.INUSE, newValue: StatusOptions.INALMACEN }],
			oldEntity: pcOld,
			newEntity: pcNew,
			userId: 'admin-99'
		})

		await subscriber.on(event)

		expect(mockDeviceRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({
				id: monitor.id,
				parentDeviceId: null,
				locationId: pcLoc
			})
		)
	})
})

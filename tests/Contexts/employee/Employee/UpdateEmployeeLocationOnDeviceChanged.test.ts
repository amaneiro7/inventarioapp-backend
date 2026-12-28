import { randomUUID } from 'node:crypto'
import { UpdateEmployeeLocationOnDeviceChanged } from '../../../../src/Contexts/employee/Employee/application/UpdateEmployeeLocationOnDeviceChanged'
import { EmployeeUpdatedDomainEvent } from '../../../../src/Contexts/employee/Employee/domain/event/EmployeeUpdatedDomainEvent'
import { DeviceUpdatedDomainEvent } from '../../../../src/Contexts/Device/Device/domain/event/DeviceUpdatedDomainEvent'
import { StatusOptions } from '../../../../src/Contexts/Device/Status/domain/StatusOptions'
import { CategoryValues } from '../../../../src/Contexts/Category/Category/domain/CategoryOptions'
import type { EmployeeRepository } from '../../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import type { EventBus } from '../../../../src/Contexts/Shared/domain/event/EventBus'

describe('UpdateEmployeeLocationOnDeviceChanged', () => {
	const employeeId = randomUUID()
	const oldLocationId = randomUUID()
	const newLocationId = randomUUID()
	const deviceId = randomUUID()
	const actorUserId = randomUUID()

	function buildDeviceUpdatedEvent(): DeviceUpdatedDomainEvent {
		const baseDevice = {
			id: deviceId,
			serial: 'SN-123',
			activo: null,
			statusId: StatusOptions.INUSE,
			categoryId: CategoryValues.COMPUTADORAS,
			brandId: randomUUID(),
			modelId: randomUUID(),
			employeeId,
			locationId: oldLocationId,
			observation: null,
			stockNumber: null,
			parentDeviceId: null
		}
		const event = new DeviceUpdatedDomainEvent({
			aggregateId: deviceId,
			oldEntity: baseDevice,
			newEntity: { ...baseDevice, locationId: newLocationId },
			changes: [{ field: 'locationId', oldValue: oldLocationId, newValue: newLocationId }]
		})
		Object.assign(event, { userId: actorUserId })
		return event
	}

	it('uses atomic updateLocation without reconstructing Employee (avoids legacy email & concurrency errors)', async () => {
		const updateLocation = jest.fn().mockResolvedValue({ updated: true, oldLocationId })
		const findById = jest.fn()
		const save = jest.fn()
		const employeeRepository = {
			updateLocation,
			findById,
			save
		} as unknown as jest.Mocked<EmployeeRepository>
		const eventBus = {
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		} as unknown as jest.Mocked<EventBus>

		const subscriber = new UpdateEmployeeLocationOnDeviceChanged({ employeeRepository, eventBus })
		await subscriber.on(buildDeviceUpdatedEvent())

		expect(updateLocation).toHaveBeenCalledWith(employeeId, newLocationId)
		expect(findById).not.toHaveBeenCalled()
		expect(save).not.toHaveBeenCalled()
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
		const published = eventBus.publish.mock.calls[0][0]
		expect(published).toHaveLength(1)
		expect(published[0]).toBeInstanceOf(EmployeeUpdatedDomainEvent)
		expect((published[0] as EmployeeUpdatedDomainEvent).changes).toEqual([
			{ field: 'locationId', oldValue: oldLocationId, newValue: newLocationId }
		])
		expect((published[0] as EmployeeUpdatedDomainEvent & { userId?: string }).userId).toBe(actorUserId)
	})

	it('does not publish event when atomic updateLocation reports no change', async () => {
		const employeeRepository = {
			updateLocation: jest.fn().mockResolvedValue({ updated: false, oldLocationId: newLocationId }),
			findById: jest.fn(),
			save: jest.fn()
		} as unknown as jest.Mocked<EmployeeRepository>
		const eventBus = {
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		} as unknown as jest.Mocked<EventBus>

		const subscriber = new UpdateEmployeeLocationOnDeviceChanged({ employeeRepository, eventBus })
		await subscriber.on(buildDeviceUpdatedEvent())

		expect(eventBus.publish).not.toHaveBeenCalled()
	})

	it('skips Employee.fromPrimitives in fallback mode when locationId already matches', async () => {
		const employeeRepository = {
			findById: jest.fn().mockResolvedValue({
				id: employeeId,
				locationId: newLocationId,
				email: 'legacy-invalid-email-without-at'
			}),
			save: jest.fn()
		} as unknown as jest.Mocked<EmployeeRepository>
		const eventBus = {
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		} as unknown as jest.Mocked<EventBus>

		const subscriber = new UpdateEmployeeLocationOnDeviceChanged({ employeeRepository, eventBus })
		await expect(subscriber.on(buildDeviceUpdatedEvent())).resolves.toBeUndefined()
		expect(employeeRepository.save).not.toHaveBeenCalled()
		expect(eventBus.publish).not.toHaveBeenCalled()
	})
})

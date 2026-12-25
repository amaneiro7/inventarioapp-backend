import { DeviceCreatedDomainEvent } from '../../Device/Device/domain/event/DeviceCreatedDomainEvent'
import { DeviceRemovedDomainEvent } from '../../Device/Device/domain/event/DeviceRemovedDomainEvent'
import { DeviceUpdatedDomainEvent } from '../../Device/Device/domain/event/DeviceUpdatedDomainEvent'
import { historyEntityTypes } from '../domain/valueObject/HistoryEntityType'
import { type DomainEventClass } from '../../Shared/domain/event/DomainEvent'
import { type DomainEventSubscriber } from '../../Shared/domain/event/DomainEventSubscriber'
import { type HistoryCreator } from './HistoryCreator'

export class CreateHistoryOnDeviceChanged implements DomainEventSubscriber<
	DeviceCreatedDomainEvent | DeviceUpdatedDomainEvent | DeviceRemovedDomainEvent
> {
	private readonly historyCreator: HistoryCreator

	constructor({ historyCreator }: { historyCreator: HistoryCreator }) {
		this.historyCreator = historyCreator
	}

	async on(event: DeviceCreatedDomainEvent | DeviceUpdatedDomainEvent | DeviceRemovedDomainEvent): Promise<void> {
		const userId = event.userId ?? null
		const aggregateId = event.aggregateId

		if (event instanceof DeviceCreatedDomainEvent) {
			const { device } = event
			await this.historyCreator.run({
				entityType: historyEntityTypes.DEVICE,
				entityId: aggregateId,
				deviceId: aggregateId,
				userId,
				employeeId: device.employeeId,
				action: 'CREATE',
				newData: device as unknown as Record<string, unknown>,
				oldData: {},
				createdAt: new Date()
			})
		} else if (event instanceof DeviceUpdatedDomainEvent) {
			const { newEntity, oldEntity } = event
			const oldEmployeeId = oldEntity.employeeId
			const newEmployeeId = newEntity.employeeId

			// Detectamos si es una transferencia directa entre dos empleados distintos
			const isTransfer = oldEmployeeId && newEmployeeId && oldEmployeeId !== newEmployeeId

			if (isTransfer) {
				// 1. Registro para el empleado saliente (Historial de "me lo quitaron")
				await this.historyCreator.run({
					entityType: historyEntityTypes.DEVICE,
					entityId: aggregateId,
					deviceId: aggregateId,
					userId,
					employeeId: oldEmployeeId,
					action: 'UNASSIGN',
					newData: newEntity as unknown as Record<string, unknown>,
					oldData: oldEntity as unknown as Record<string, unknown>,
					createdAt: new Date()
				})
				// 2. Registro para el empleado entrante (Historial de "me lo dieron")
				await this.historyCreator.run({
					entityType: historyEntityTypes.DEVICE,
					entityId: aggregateId,
					deviceId: aggregateId,
					userId,
					employeeId: newEmployeeId,
					action: 'ASSIGN',
					newData: newEntity as unknown as Record<string, unknown>,
					oldData: oldEntity as unknown as Record<string, unknown>,
					createdAt: new Date()
				})
			} else if (!oldEmployeeId && newEmployeeId) {
				// Asignación simple (Null -> A)
				await this.historyCreator.run({
					entityType: historyEntityTypes.DEVICE,
					entityId: aggregateId,
					deviceId: aggregateId,
					userId,
					employeeId: newEmployeeId,
					action: 'ASSIGN',
					newData: newEntity as unknown as Record<string, unknown>,
					oldData: oldEntity as unknown as Record<string, unknown>,
					createdAt: new Date()
				})
			} else if (oldEmployeeId && !newEmployeeId) {
				// Desvinculación simple (A -> Null)
				await this.historyCreator.run({
					entityType: historyEntityTypes.DEVICE,
					entityId: aggregateId,
					deviceId: aggregateId,
					userId,
					employeeId: oldEmployeeId,
					action: 'UNASSIGN',
					newData: newEntity as unknown as Record<string, unknown>,
					oldData: oldEntity as unknown as Record<string, unknown>,
					createdAt: new Date()
				})
			} else {
				// Cambio de datos sin cambio de asignación (A -> A o Null -> Null)
				await this.historyCreator.run({
					entityType: historyEntityTypes.DEVICE,
					entityId: aggregateId,
					deviceId: aggregateId,
					userId,
					employeeId: newEmployeeId ?? oldEmployeeId,
					action: 'UPDATE',
					newData: newEntity as unknown as Record<string, unknown>,
					oldData: oldEntity as unknown as Record<string, unknown>,
					createdAt: new Date()
				})
			}
		} else if (event instanceof DeviceRemovedDomainEvent) {
			await this.historyCreator.run({
				entityType: historyEntityTypes.DEVICE,
				entityId: aggregateId,
				deviceId: null,
				userId,
				employeeId: null,
				action: 'DELETE',
				newData: {},
				oldData: event.toPrimitives() as unknown as Record<string, unknown>,
				createdAt: event.occurredOn ?? new Date()
			})
		}
	}

	subscribedTo(): DomainEventClass[] {
		return [DeviceCreatedDomainEvent, DeviceUpdatedDomainEvent, DeviceRemovedDomainEvent]
	}
}

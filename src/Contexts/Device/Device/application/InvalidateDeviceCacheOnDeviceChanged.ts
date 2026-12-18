import { CityUpdatedDomainEvent } from '../../../Location/City/domain/event/CityUpdatedDomainEvent'
import { RegionUpdatedDomainEvent } from '../../../Location/Region/domain/events/RegionUpdatedDomainEvent'
import { CargoUpdatedDomainEvent } from '../../../employee/Cargo/domain/event/CargoUpdatedDomainEvent'
import { BrandUpdatedDomainEvent } from '../../../Brand/domain/event/BrandUpdatedDomainEvent'
import { SiteUpdatedDomainEvent } from '../../../Location/Site/domain/event/SiteUpdatedDomainEvent'
import { DeviceCreatedDomainEvent } from '../domain/event/DeviceCreatedDomainEvent'
import { DeviceUpdatedDomainEvent } from '../domain/event/DeviceUpdatedDomainEvent'
import { DeviceRemovedDomainEvent } from '../domain/event/DeviceRemovedDomainEvent'
import { EmployeeUpdatedDomainEvent } from '../../../employee/Employee/domain/event/EmployeeUpdatedDomainEvent'
import { LocationUpdatedDomainEvent } from '../../../Location/Location/domain/event/LocationUpdatedDomainEvent'
import { ProcessorUpdatedDomainEvent } from '../../../Features/Processor/domain/event/ProcessorUpdatedDomainEvent'
import { UnidadUpdatedDomainEvent } from '../../../employee/Unidad/domain/event/UnidadUpdatedDomainEvent'
import { type DomainEventClass } from '../../../Shared/domain/event/DomainEvent'
import { type DomainEventSubscriber } from '../../../Shared/domain/event/DomainEventSubscriber'
import { type CacheInvalidator } from '../../../Shared/domain/repository/CacheInvalidator'

export class InvalidateDeviceCacheOnDeviceChanged implements DomainEventSubscriber<
	| DeviceCreatedDomainEvent
	| DeviceUpdatedDomainEvent
	| DeviceRemovedDomainEvent
	| BrandUpdatedDomainEvent
	| ProcessorUpdatedDomainEvent
	| EmployeeUpdatedDomainEvent
	| CargoUpdatedDomainEvent
	| UnidadUpdatedDomainEvent
	| LocationUpdatedDomainEvent
	| SiteUpdatedDomainEvent
	| CityUpdatedDomainEvent
	| RegionUpdatedDomainEvent
> {
	private readonly invalidator: CacheInvalidator

	constructor({ deviceRepository }: { deviceRepository: CacheInvalidator }) {
		this.invalidator = deviceRepository
	}

	async on(
		event:
			| DeviceCreatedDomainEvent
			| DeviceUpdatedDomainEvent
			| DeviceRemovedDomainEvent
			| BrandUpdatedDomainEvent
			| ProcessorUpdatedDomainEvent
			| EmployeeUpdatedDomainEvent
			| CargoUpdatedDomainEvent
			| UnidadUpdatedDomainEvent
			| LocationUpdatedDomainEvent
			| SiteUpdatedDomainEvent
			| CityUpdatedDomainEvent
			| RegionUpdatedDomainEvent
	): Promise<void> {
		const isDeviceEvent =
			event instanceof DeviceCreatedDomainEvent ||
			event instanceof DeviceUpdatedDomainEvent ||
			event instanceof DeviceRemovedDomainEvent

		if (isDeviceEvent) {
			const { serial, activo } = event as
				DeviceCreatedDomainEvent | DeviceUpdatedDomainEvent | DeviceRemovedDomainEvent

			let oldSerial: string | undefined
			let oldActivo: string | null | undefined
			let computerName: string | undefined
			let oldComputerName: string | undefined
			let brandId: string | undefined
			let oldBrandId: string | undefined
			let categoryId: string | undefined
			let oldCategoryId: string | undefined
			let parentDeviceId: string | null | undefined
			let oldParentDeviceId: string | null | undefined

			if (event instanceof DeviceCreatedDomainEvent) {
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				const device = event.device as any
				computerName = device.computerName
				brandId = device.brandId
				categoryId = device.categoryId
				parentDeviceId = device.parentDeviceId
			} else if (event instanceof DeviceUpdatedDomainEvent) {
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				const newDevice = event.newEntity as any
				// eslint-disable-next-line @typescript-eslint/no-explicit-any
				const oldDevice = event.oldEntity as any

				computerName = newDevice.computerName
				brandId = newDevice.brandId
				categoryId = newDevice.categoryId
				parentDeviceId = newDevice.parentDeviceId

				if (oldDevice.serial && oldDevice.serial !== newDevice.serial) {
					oldSerial = oldDevice.serial
				}
				if (oldDevice.activo && oldDevice.activo !== newDevice.activo) {
					oldActivo = oldDevice.activo
				}
				if (oldDevice.brandId && oldDevice.brandId !== newDevice.brandId) {
					oldBrandId = oldDevice.brandId
				}
				if (oldDevice.categoryId && oldDevice.categoryId !== newDevice.categoryId) {
					oldCategoryId = oldDevice.categoryId
				}
				if (oldDevice.computerName && oldDevice.computerName !== newDevice.computerName) {
					oldComputerName = oldDevice.computerName
				}
				if (oldDevice.parentDeviceId && oldDevice.parentDeviceId !== newDevice.parentDeviceId) {
					oldParentDeviceId = oldDevice.parentDeviceId
				}
			}

			await this.invalidator.invalidate({
				id: event.aggregateId,
				key: event.aggregateId,
				serial,
				oldSerial,
				activo,
				oldActivo,
				computerName,
				oldComputerName,
				brandId,
				oldBrandId,
				categoryId,
				oldCategoryId,
				parentDeviceId,
				oldParentDeviceId
			})
		} else {
			await this.invalidator.invalidate()
		}
	}

	subscribedTo(): DomainEventClass[] {
		return [
			DeviceCreatedDomainEvent,
			DeviceUpdatedDomainEvent,
			DeviceRemovedDomainEvent,
			BrandUpdatedDomainEvent,
			ProcessorUpdatedDomainEvent,
			EmployeeUpdatedDomainEvent,
			CargoUpdatedDomainEvent,
			UnidadUpdatedDomainEvent,
			LocationUpdatedDomainEvent,
			SiteUpdatedDomainEvent,
			CityUpdatedDomainEvent,
			RegionUpdatedDomainEvent
		]
	}
}

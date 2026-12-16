import { DeviceUpdatedDomainEvent } from './DeviceUpdatedDomainEvent'
import { StatusOptions } from '../../../Status/domain/StatusOptions'
import { DeviceFactory } from '../entity/DeviceFactory'
import { DeviceConsistencyValidator } from '../service/DeviceConsistencyValidator'
import type { LocationRepository } from '../../../../Location/Location/domain/repository/LocationRepository'
import type { ModelSeriesRepository } from '../../../../ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import type { DomainEventClass } from '../../../../Shared/domain/event/DomainEvent'
import type { EventBus } from '../../../../Shared/domain/event/EventBus'
import type { DomainEventSubscriber } from '../../../../Shared/domain/event/DomainEventSubscriber'
import type { DeviceRepository } from '../repository/DeviceRepository'

export class SyncPeripheralsOnParentDeviceChanged implements DomainEventSubscriber<DeviceUpdatedDomainEvent> {
	private readonly deviceRepository: DeviceRepository
	private readonly locationRepository: LocationRepository
	private readonly modelSeriesRepository: ModelSeriesRepository
	private readonly eventBus: EventBus
	private readonly validator = new DeviceConsistencyValidator()

	constructor({
		deviceRepository,
		locationRepository,
		modelSeriesRepository,
		eventBus
	}: {
		deviceRepository: DeviceRepository
		locationRepository: LocationRepository
		modelSeriesRepository: ModelSeriesRepository
		eventBus: EventBus
	}) {
		this.deviceRepository = deviceRepository
		this.locationRepository = locationRepository
		this.modelSeriesRepository = modelSeriesRepository
		this.eventBus = eventBus
	}

	async on(event: DeviceUpdatedDomainEvent): Promise<void> {
		const { newEntity, oldEntity } = event

		const assignmentChanged =
			newEntity.employeeId !== oldEntity.employeeId ||
			newEntity.locationId !== oldEntity.locationId ||
			newEntity.statusId !== oldEntity.statusId

		if (!assignmentChanged) return

		const peripherals = await this.deviceRepository.findByParentDeviceId(event.aggregateId)
		if (peripherals.length === 0) return

		const isParentInactive =
			newEntity.statusId === StatusOptions.INALMACEN ||
			newEntity.statusId === StatusOptions.PORDESINCORPORAR ||
			newEntity.statusId === StatusOptions.DESINCORPORADO

		const parentLocation =
			!isParentInactive && newEntity.locationId
				? await this.locationRepository.findById(newEntity.locationId)
				: null

		for (const peripheralDto of peripherals) {
			const peripheralEntity = await DeviceFactory.fromPrimitives(peripheralDto)
			const model = await this.modelSeriesRepository.findById(peripheralDto.modelId)
			const oldSnapshot = structuredClone(peripheralEntity.toPrimitives())

			// Si el padre queda inactivo, conservamos la ubicación propia del periférico al desvincularlo
			const peripheralLocation = isParentInactive
				? peripheralDto.locationId
					? await this.locationRepository.findById(peripheralDto.locationId)
					: null
				: parentLocation

			const typeOfSite = peripheralLocation?.typeOfSiteId ?? null

			const updateParams = isParentInactive
				? { parentDeviceId: null } // Si la PC se guarda o desincorpora, liberamos el vínculo del periférico
				: {
						employeeId: newEntity.employeeId,
						locationId: newEntity.locationId
					}

			const changes = peripheralEntity.update(
				updateParams,
				{
					typeOfSite,
					generic: model?.generic ?? true,
					parentDevice: isParentInactive ? null : newEntity
				},
				this.validator
			)

			if (changes.length > 0) {
				peripheralEntity.registerUpdateEvent({
					changes,
					newEntity: peripheralEntity.toPrimitives(),
					oldEntity: oldSnapshot
				})
				await this.deviceRepository.save(peripheralEntity.toPrimitives())
				const peripheralEvents = peripheralEntity.pullDomainEvents()
				if (event.userId) {
					peripheralEvents.forEach(evt => Object.assign(evt, { userId: event.userId }))
				}
				await this.eventBus.publish(peripheralEvents)
			}
		}
	}

	subscribedTo(): DomainEventClass[] {
		return [DeviceUpdatedDomainEvent]
	}
}

import { type Transaction } from 'sequelize'
import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { type DomainEvent } from '../../../Shared/domain/event/DomainEvent'
import { StatusOptions } from '../../Status/domain/StatusOptions'
import { Device } from '../domain/entity/Device'
import { DeviceFactory } from '../domain/entity/DeviceFactory'
import { DeviceDoesNotExistError } from '../domain/errors/DeviceDoesNotExistError'
import {
	BLOCKED_PARENT_STATUSES,
	COMPUTER_CATEGORIES,
	DeviceConsistencyValidator,
	PERIPHERAL_CATEGORIES,
	type ParentDeviceValidationData
} from '../domain/service/DeviceConsistencyValidator'
import type { Primitives } from '../../../Shared/domain/value-object/Primitives'
import type { TypeOfSiteId } from '../../../Location/TypeOfSite/domain/valueObject/TypeOfSiteId'
import type { LocationRepository } from '../../../Location/Location/domain/repository/LocationRepository'
import type { ModelSeriesRepository } from '../../../ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import type { EventBus } from '../../../Shared/domain/event/EventBus'
import type { DeviceDto, DeviceParams, DevicePrimitives } from '../domain/dto/Device.dto'
import type { DeviceRepository } from '../domain/repository/DeviceRepository'
import type { DeviceId } from '../domain/valueObject/DeviceId'

const EMPLOYEE_REQUIRED_STATUSES: string[] = [StatusOptions.PRESTAMO, StatusOptions.CONTINGENCIA, StatusOptions.GUARDIA]

export interface PreparedPeripheralUpdate {
	entity: Device
	oldSnapshot: DevicePrimitives
	changes: ReturnType<Device['update']>
}

/**
 * @description Coordinates validation and bidirectional synchronization between a parent computer
 * and its attached peripheral devices when managed from the parent device use cases.
 */
export class DevicePeripheralSyncService {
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

	/**
	 * @description Validates target peripherals and prepares all child entity updates
	 * before the parent device is persisted, ensuring invalid child states fail fast.
	 */
	async prepareSync({
		parentEntity,
		parentLocationTypeOfSite,
		peripheralIds,
		isNewParent = false,
		syncExistingChildren = false
	}: {
		parentEntity: Device
		parentLocationTypeOfSite: Primitives<TypeOfSiteId> | null
		peripheralIds?: Primitives<DeviceId>[]
		isNewParent?: boolean
		syncExistingChildren?: boolean
	}): Promise<PreparedPeripheralUpdate[]> {
		const hasExplicitList = peripheralIds !== undefined
		if (!hasExplicitList && !syncExistingChildren) {
			return []
		}

		const uniqueTargetIds = hasExplicitList ? [...new Set(peripheralIds.filter(Boolean))] : undefined

		if (uniqueTargetIds && uniqueTargetIds.length > 0) {
			this.assertParentCanHoldPeripherals(parentEntity, uniqueTargetIds)
		}

		const currentChildren = isNewParent
			? []
			: await this.deviceRepository.findByParentDeviceId(parentEntity.idValue)
		const { toRemove, toSync } = await this.resolveDiff({
			parentEntity,
			uniqueTargetIds,
			currentChildren
		})

		if (toRemove.length === 0 && toSync.length === 0) {
			return []
		}

		const parentIsBlocked = BLOCKED_PARENT_STATUSES.includes(parentEntity.statusValue)
		const locationTypeCache = new Map<string, Primitives<TypeOfSiteId> | null>()
		const modelGenericCache = new Map<string, boolean>()
		const prepared: PreparedPeripheralUpdate[] = []

		for (const childDto of toRemove) {
			const clearEmployee = parentIsBlocked && !EMPLOYEE_REQUIRED_STATUSES.includes(childDto.statusId)
			const typeOfSite = await this.resolveLocationTypeOfSite(childDto.locationId, locationTypeCache)
			const generic = await this.resolveModelGeneric(childDto.modelId, modelGenericCache)

			const updateParams: Partial<DeviceParams> = clearEmployee
				? { parentDeviceId: null, employeeId: null }
				: { parentDeviceId: null }

			const preparedUpdate = await this.buildPreparedUpdate({
				childDto,
				updateParams,
				typeOfSite,
				generic,
				parentDevice: null
			})
			if (preparedUpdate) prepared.push(preparedUpdate)
		}

		const parentValidationData: ParentDeviceValidationData = {
			id: parentEntity.idValue,
			categoryId: parentEntity.categoryValue,
			statusId: parentEntity.statusValue,
			employeeId: parentEntity.employeeValue,
			locationId: parentEntity.locationValue
		}

		for (const childDto of toSync) {
			this.assertPeripheralEligible(childDto)
			const generic = await this.resolveModelGeneric(childDto.modelId, modelGenericCache)
			const updateParams = this.buildAttachParams({ childDto, parentEntity })

			const preparedUpdate = await this.buildPreparedUpdate({
				childDto,
				updateParams,
				typeOfSite: parentLocationTypeOfSite,
				generic,
				parentDevice: parentValidationData
			})
			if (preparedUpdate) prepared.push(preparedUpdate)
		}

		return prepared
	}

	/**
	 * @description Persists prepared peripheral updates and publishes their domain events with user context.
	 */
	async commitSync({
		preparedUpdates,
		userId,
		transaction,
		deferEvents = false
	}: {
		preparedUpdates: PreparedPeripheralUpdate[]
		userId: string
		transaction?: Transaction
		deferEvents?: boolean
	}): Promise<DomainEvent[]> {
		const collectedEvents: DomainEvent[] = []
		for (const { entity, oldSnapshot, changes } of preparedUpdates) {
			const newEntity = entity.toPrimitives()
			entity.registerUpdateEvent({
				changes,
				newEntity,
				oldEntity: oldSnapshot
			})
			if (transaction) {
				await this.deviceRepository.save(newEntity, transaction)
			} else {
				await this.deviceRepository.save(newEntity)
			}
			const events = entity.pullDomainEvents()
			events.forEach(event => Object.assign(event, { userId }))
			collectedEvents.push(...events)
			if (!deferEvents) {
				await this.eventBus.publish(events)
			}
		}
		return collectedEvents
	}

	private assertParentCanHoldPeripherals(parentEntity: Device, targetIds: string[]): void {
		if (!COMPUTER_CATEGORIES.includes(parentEntity.categoryValue)) {
			throw new InvalidArgumentError(
				'Solo una computadora, laptop, servidor o all-in-one puede tener periféricos asignados.'
			)
		}
		if (BLOCKED_PARENT_STATUSES.includes(parentEntity.statusValue)) {
			throw new InvalidArgumentError(
				'No se pueden asignar periféricos a un equipo en almacén, por desincorporar o desincorporado.'
			)
		}
		if (targetIds.includes(parentEntity.idValue)) {
			throw new InvalidArgumentError('Un dispositivo no puede ser periférico de sí mismo.')
		}
	}

	private assertPeripheralEligible(childDto: DeviceDto): void {
		if (COMPUTER_CATEGORIES.includes(childDto.categoryId)) {
			throw new InvalidArgumentError('Una computadora no puede estar asignada como periférico de otro equipo.')
		}
		if (!PERIPHERAL_CATEGORIES.includes(childDto.categoryId)) {
			throw new InvalidArgumentError('La categoría del dispositivo no está permitida como periférico.')
		}
		if (
			childDto.statusId === StatusOptions.PORDESINCORPORAR ||
			childDto.statusId === StatusOptions.DESINCORPORADO
		) {
			throw new InvalidArgumentError(
				'No se puede asignar un periférico que está por desincorporar o desincorporado.'
			)
		}
	}

	private async resolveDiff({
		parentEntity,
		uniqueTargetIds,
		currentChildren
	}: {
		parentEntity: Device
		uniqueTargetIds?: string[]
		currentChildren: DeviceDto[]
	}): Promise<{ toRemove: DeviceDto[]; toSync: DeviceDto[] }> {
		if (uniqueTargetIds === undefined) {
			if (currentChildren.length === 0) {
				return { toRemove: [], toSync: [] }
			}
			const parentIsBlocked = BLOCKED_PARENT_STATUSES.includes(parentEntity.statusValue)
			return parentIsBlocked
				? { toRemove: currentChildren, toSync: [] }
				: { toRemove: [], toSync: currentChildren }
		}

		const targetPeripherals =
			uniqueTargetIds.length > 0 ? await this.deviceRepository.findByIds(uniqueTargetIds) : []
		const foundMap = new Map(targetPeripherals.map(device => [device.id, device]))

		for (const targetId of uniqueTargetIds) {
			if (!foundMap.has(targetId)) {
				throw new DeviceDoesNotExistError(targetId)
			}
		}

		const targetSet = new Set(uniqueTargetIds)
		const toRemove = currentChildren.filter(child => !targetSet.has(child.id))
		const toSync = uniqueTargetIds.map(id => foundMap.get(id)!)

		return { toRemove, toSync }
	}

	private buildAttachParams({
		childDto,
		parentEntity
	}: {
		childDto: DeviceDto
		parentEntity: Device
	}): Partial<DeviceParams> {
		const params: Partial<DeviceParams> = {
			parentDeviceId: parentEntity.idValue,
			employeeId: parentEntity.employeeValue,
			locationId: parentEntity.locationValue
		}

		const shouldTransitionToInUse =
			childDto.statusId === StatusOptions.INALMACEN ||
			((childDto.statusId === StatusOptions.DISPONIBLE || childDto.statusId === StatusOptions.JORNADA) &&
				parentEntity.employeeValue !== null)

		if (shouldTransitionToInUse) {
			params.statusId = StatusOptions.INUSE
			params.stockNumber = null
		}

		return params
	}

	private async buildPreparedUpdate({
		childDto,
		updateParams,
		typeOfSite,
		generic,
		parentDevice
	}: {
		childDto: DeviceDto
		updateParams: Partial<DeviceParams>
		typeOfSite: Primitives<TypeOfSiteId> | null
		generic: boolean
		parentDevice: ParentDeviceValidationData | null
	}): Promise<PreparedPeripheralUpdate | null> {
		const entity = await DeviceFactory.fromPrimitives(childDto)
		const oldSnapshot = structuredClone(entity.toPrimitives())
		const changes = entity.update(updateParams, { typeOfSite, generic, parentDevice }, this.validator)

		if (changes.length === 0) return null

		return { entity, oldSnapshot, changes }
	}

	private async resolveLocationTypeOfSite(
		locationId: string | null,
		cache: Map<string, Primitives<TypeOfSiteId> | null>
	): Promise<Primitives<TypeOfSiteId> | null> {
		if (!locationId) return null
		if (cache.has(locationId)) return cache.get(locationId) ?? null

		const location = await this.locationRepository.findById(locationId)
		const typeOfSite = location?.typeOfSiteId ?? null
		cache.set(locationId, typeOfSite)
		return typeOfSite
	}

	private async resolveModelGeneric(modelId: string, cache: Map<string, boolean>): Promise<boolean> {
		if (cache.has(modelId)) return cache.get(modelId) ?? true

		const model = await this.modelSeriesRepository.findById(modelId)
		const generic = model?.generic ?? true
		cache.set(modelId, generic)
		return generic
	}
}

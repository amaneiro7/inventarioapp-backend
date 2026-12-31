import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { type UserAuthorizationService } from '../../../AccessControl/AccessPolicy/application/UserAuthorizationService'
import { DeviceConsistencyValidator } from '../domain/service/DeviceConsistencyValidator'
import { ModelSeriesExistenceChecker } from '../../../ModelSeries/ModelSeries/domain/service/ModelSeriesExistanceChecker'
import { DeviceActivoUniquenessChecker } from '../domain/service/DeviceActivoUniquenessChecker'
import { DeviceSerialUniquenessChecker } from '../domain/service/DeviceSerialUniquenessChecker'
import { StatusExistenceChecker } from '../../Status/domain/service/StatusExistanceChecker'
import { EmployeeExistenceChecker } from '../../../employee/Employee/domain/service/EmployeeExistanceChecker'
import { LocationExistenceChecker } from '../../../Location/Location/domain/service/LocationExistanceChecker'
import { DeviceFactory } from '../domain/entity/DeviceFactory'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type DeviceParams } from '../domain/dto/Device.dto'
import { type DeviceRepository } from '../domain/repository/DeviceRepository'
import { type ModelSeriesRepository } from '../../../ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import { type StatusRepository } from '../../Status/domain/repository/StatusRepository'
import { type EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { type LocationRepository } from '../../../Location/Location/domain/repository/LocationRepository'
import { type OperatingSystemArqRepository } from '../../../Features/OperatingSystem/OperatingSystemArq/domain/repository/OperatingSystemArqRepository'
import { type OperatingSystemRepository } from '../../../Features/OperatingSystem/OperatingSystem/domain/repository/OperatingSystemRepository'
import { type HardDriveTypeRepository } from '../../../Features/HardDrive/HardDriveType/domain/repository/HardDriveTypeRepository'
import { type HardDriveCapacityRepository } from '../../../Features/HardDrive/HardDriveCapacity/domain/repository/HardDriveCapacityRepository'
import { type ProcessorRepository } from '../../../Features/Processor/domain/repository/ProcessorRepository'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { DevicePeripheralSyncService } from './DevicePeripheralSyncService'
import { ParentDeviceDoesNotExistError } from '../domain/errors/ParentDeviceDoesNotExistError'

/**
 * @description Use case for creating a new Device.
 * Orchestrates the validation of dependencies (Brand, Category, Model, Employee)
 * and delegates the creation logic to the DeviceFactory.
 */
export class DeviceCreator {
	private readonly deviceRepository: DeviceRepository
	private readonly eventBus: EventBus
	private readonly deviceSerialUniquenessChecker: DeviceSerialUniquenessChecker
	private readonly deviceActivoUniquenessChecker: DeviceActivoUniquenessChecker
	private readonly statusExistenceChecker: StatusExistenceChecker
	private readonly modelSeriesExistenceChecker: ModelSeriesExistenceChecker
	private readonly employeeExistenceChecker: EmployeeExistenceChecker
	private readonly locationExistenceChecker: LocationExistenceChecker
	private readonly deviceFactory: DeviceFactory
	private readonly deviceConsistencyValidator = new DeviceConsistencyValidator()
	private readonly devicePeripheralSyncService: DevicePeripheralSyncService
	private readonly userAuthorizationService?: UserAuthorizationService
	constructor({
		deviceRepository,
		employeeRepository,
		modelSeriesRepository,
		statusRepository,
		locationRepository,
		hardDriveCapacityRepository,
		hardDriveTypeRepository,
		operatingSystemRepository,
		operatingSystemArqRepository,
		processorRepository,
		eventBus,
		userAuthorizationService
	}: {
		deviceRepository: DeviceRepository
		statusRepository: StatusRepository
		modelSeriesRepository: ModelSeriesRepository
		employeeRepository: EmployeeRepository
		locationRepository: LocationRepository
		processorRepository: ProcessorRepository
		hardDriveCapacityRepository: HardDriveCapacityRepository
		hardDriveTypeRepository: HardDriveTypeRepository
		operatingSystemRepository: OperatingSystemRepository
		operatingSystemArqRepository: OperatingSystemArqRepository
		eventBus: EventBus
		userAuthorizationService?: UserAuthorizationService
	}) {
		this.deviceRepository = deviceRepository
		this.eventBus = eventBus
		// Inicializar Checkers
		this.deviceSerialUniquenessChecker = new DeviceSerialUniquenessChecker(deviceRepository)
		this.deviceActivoUniquenessChecker = new DeviceActivoUniquenessChecker(deviceRepository)
		this.statusExistenceChecker = new StatusExistenceChecker(statusRepository)
		this.modelSeriesExistenceChecker = new ModelSeriesExistenceChecker(modelSeriesRepository)
		this.employeeExistenceChecker = new EmployeeExistenceChecker(employeeRepository)
		this.locationExistenceChecker = new LocationExistenceChecker(locationRepository)
		// Inicializar Factory con sus dependencias
		this.deviceFactory = new DeviceFactory({
			deviceRepository,
			processorRepository,
			hardDriveCapacityRepository,
			hardDriveTypeRepository,
			operatingSystemArqRepository,
			operatingSystemRepository
		})
		this.devicePeripheralSyncService = new DevicePeripheralSyncService({
			deviceRepository,
			locationRepository,
			modelSeriesRepository,
			eventBus
		})
		this.userAuthorizationService = userAuthorizationService
	}

	/**
	 * @description Executes the device creation process.
	 * @param {DeviceParams} params - The parameters for creating the device.
	 * @returns {Promise<void>}
	 */
	async run({
		params,
		user,
		suppressSecurityAlert
	}: {
		params: DeviceParams
		user?: JwtPayloadUser
		suppressSecurityAlert?: boolean
	}): Promise<void> {
		if (!user?.sub) {
			throw new InvalidArgumentError('User is required to perform this action.')
		}
		await this.userAuthorizationService?.ensureCategoryAccess(user, params.categoryId)
		const effectiveParams: DeviceParams = { ...params }
		let parentDevice = null

		if (effectiveParams.parentDeviceId) {
			parentDevice = await this.deviceRepository.findById(effectiveParams.parentDeviceId)
			if (!parentDevice) {
				throw new ParentDeviceDoesNotExistError(effectiveParams.parentDeviceId)
			}
			// Heredar empleado y ubicación de la PC padre antes de las validaciones
			effectiveParams.employeeId = parentDevice.employeeId
			effectiveParams.locationId = parentDevice.locationId
		}

		const { modelId, brandId, categoryId, activo, statusId, employeeId, locationId, serial } = effectiveParams

		// 1. Validaciones Globales (Existencia y Unicidad)
		const [modelSeries, location] = await Promise.all([
			this.modelSeriesExistenceChecker.ensureExist({
				modelSeriesId: modelId,
				brandId,
				categoryId
			}),
			this.locationExistenceChecker.ensureExist(locationId),
			this.deviceSerialUniquenessChecker.ensureUnique({ serial, brandId, categoryId }),
			this.deviceActivoUniquenessChecker.ensureUnique(activo),
			this.statusExistenceChecker.ensureExist(statusId),
			this.employeeExistenceChecker.ensureExist(employeeId)
		])
		const generic = modelSeries?.generic ?? false
		const typeOfSite = location?.typeOfSiteId ?? null

		// 2. Creación del Agregado (La Factory valida componentes internos como CPU, RAM, etc.)
		const device = await this.deviceFactory.create(effectiveParams)

		// 3. Validación de reglas de negocio
		this.deviceConsistencyValidator.validate({ device, generic, typeOfSite, parentDevice })

		// 4. Validar y preparar periféricos hijos (si se enviaron peripheralIds) antes de persistir
		const preparedPeripherals = await this.devicePeripheralSyncService.prepareSync({
			parentEntity: device,
			parentLocationTypeOfSite: typeOfSite,
			peripheralIds: params.peripheralIds,
			isNewParent: true
		})

		// 5. Persistencia atómica del dispositivo padre y sus periféricos
		let peripheralEvents: Awaited<ReturnType<DevicePeripheralSyncService['commitSync']>> = []
		if (preparedPeripherals.length > 0 && this.deviceRepository.runInTransaction) {
			peripheralEvents = await this.deviceRepository.runInTransaction(async transaction => {
				await this.deviceRepository.save(device.toPrimitives(), transaction)
				return this.devicePeripheralSyncService.commitSync({
					preparedUpdates: preparedPeripherals,
					userId: user.sub,
					transaction,
					deferEvents: true
				})
			})
		} else {
			await this.deviceRepository.save(device.toPrimitives())
			await this.devicePeripheralSyncService.commitSync({
				preparedUpdates: preparedPeripherals,
				userId: user.sub
			})
		}

		// 6. Publicación de Eventos (solo tras commit exitoso)
		if (peripheralEvents.length > 0) {
			await this.eventBus.publish(peripheralEvents)
		}
		const events = device.pullDomainEvents()
		events.forEach(event =>
			Object.assign(event, {
				userId: user.sub,
				...(suppressSecurityAlert ? { suppressSecurityAlert: true } : {})
			})
		)
		await this.eventBus.publish(events)
	}
}

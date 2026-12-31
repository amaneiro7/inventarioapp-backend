import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import { OptimisticConcurrencyError } from '../../../Shared/domain/errors/OptimisticConcurrencyError'
import { PERMISSIONS } from '../../../Shared/domain/permissions'
import { type UserAuthorizationService } from '../../../AccessControl/AccessPolicy/application/UserAuthorizationService'
import { Device, type DeviceUpdateContext } from '../domain/entity/Device'
import { DeviceDoesNotExistError } from '../domain/errors/DeviceDoesNotExistError'
import { ParentDeviceDoesNotExistError } from '../domain/errors/ParentDeviceDoesNotExistError'
import { DeviceId } from '../domain/valueObject/DeviceId'
import { DevicePeripheralSyncService } from './DevicePeripheralSyncService'
import {
	COMPUTER_CATEGORIES,
	DeviceConsistencyValidator,
	type ParentDeviceValidationData
} from '../domain/service/DeviceConsistencyValidator'
import { DeviceActivoUniquenessChecker } from '../domain/service/DeviceActivoUniquenessChecker'
import { StatusExistenceChecker } from '../../Status/domain/service/StatusExistanceChecker'
import { EmployeeExistenceChecker } from '../../../employee/Employee/domain/service/EmployeeExistanceChecker'
import { LocationExistenceChecker } from '../../../Location/Location/domain/service/LocationExistanceChecker'
import { ComputerNameUniquenessChecker } from '../domain/service/ComputerNameUniquenessChecker'
import { ProcessorExistenceChecker } from '../../../Features/Processor/domain/service/ProcessorExistanceChecker'
import { HardDriveCapacityExistenceChecker } from '../../../Features/HardDrive/HardDriveCapacity/domain/service/HardDriveCapacityExistanceChecker'
import { HardDriveTypeExistenceChecker } from '../../../Features/HardDrive/HardDriveType/domain/service/HardDriveTypeExistanceChecker'
import { OperatingSystemExistenceChecker } from '../../../Features/OperatingSystem/OperatingSystem/domain/service/OperatingSystemExistanceChecker'
import { OperatingSystemArqExistenceChecker } from '../../../Features/OperatingSystem/OperatingSystemArq/domain/service/OperatingSystemArqExistanceChecker'
import { DeviceFactory } from '../domain/entity/DeviceFactory'
import { DeviceComputer } from '../domain/entity/Computer'
import { DeviceHardDrive } from '../domain/entity/HardDrive'
import { DeviceSerialUniquenessChecker } from '../domain/service/DeviceSerialUniquenessChecker'
import { ModelSeriesExistenceChecker } from '../../../ModelSeries/ModelSeries/domain/service/ModelSeriesExistanceChecker'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type DeviceRepository } from '../domain/repository/DeviceRepository'
import { type Primitives } from '../../../Shared/domain/value-object/Primitives'
import { type HardDriveCapacityRepository } from '../../../Features/HardDrive/HardDriveCapacity/domain/repository/HardDriveCapacityRepository'
import { type HardDriveTypeRepository } from '../../../Features/HardDrive/HardDriveType/domain/repository/HardDriveTypeRepository'
import { type OperatingSystemRepository } from '../../../Features/OperatingSystem/OperatingSystem/domain/repository/OperatingSystemRepository'
import { type OperatingSystemArqRepository } from '../../../Features/OperatingSystem/OperatingSystemArq/domain/repository/OperatingSystemArqRepository'
import { type ProcessorRepository } from '../../../Features/Processor/domain/repository/ProcessorRepository'
import { type ModelSeriesRepository } from '../../../ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import { type EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { type StatusRepository } from '../../Status/domain/repository/StatusRepository'
import { type LocationRepository } from '../../../Location/Location/domain/repository/LocationRepository'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { type TypeOfSiteId } from '../../../Location/TypeOfSite/domain/valueObject/TypeOfSiteId'
import { type Generic } from '../../../ModelSeries/ModelSeries/domain/valueObject/Generic'
import { type DeviceParams } from '../domain/dto/Device.dto'
import { type DeviceComputerParams } from '../domain/dto/Computer.dto'
import { type DeviceHardDriveParams } from '../domain/dto/HardDrive.dto'

export class DeviceUpdater {
	private readonly deviceRepository: DeviceRepository
	private readonly processorRepository: ProcessorRepository
	private readonly hardDriveCapacityRepository: HardDriveCapacityRepository
	private readonly hardDriveTypeRepository: HardDriveTypeRepository
	private readonly operatingSystemRepository: OperatingSystemRepository
	private readonly operatingSystemArqRepository: OperatingSystemArqRepository
	private readonly statusRepository: StatusRepository
	private readonly locationRepository: LocationRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly modelSeriesRepository: ModelSeriesRepository
	private readonly eventBus: EventBus
	private readonly deviceConsistencyValidator = new DeviceConsistencyValidator()
	private readonly devicePeripheralSyncService: DevicePeripheralSyncService
	private readonly userAuthorizationService?: UserAuthorizationService

	constructor({
		deviceRepository,
		employeeRepository,
		hardDriveCapacityRepository,
		hardDriveTypeRepository,
		operatingSystemRepository,
		operatingSystemArqRepository,
		processorRepository,
		statusRepository,
		locationRepository,
		modelSeriesRepository,
		eventBus,
		userAuthorizationService
	}: {
		deviceRepository: DeviceRepository
		processorRepository: ProcessorRepository
		hardDriveCapacityRepository: HardDriveCapacityRepository
		hardDriveTypeRepository: HardDriveTypeRepository
		operatingSystemRepository: OperatingSystemRepository
		operatingSystemArqRepository: OperatingSystemArqRepository
		statusRepository: StatusRepository
		locationRepository: LocationRepository
		employeeRepository: EmployeeRepository
		modelSeriesRepository: ModelSeriesRepository
		eventBus: EventBus
		userAuthorizationService?: UserAuthorizationService
	}) {
		this.deviceRepository = deviceRepository
		this.processorRepository = processorRepository
		this.hardDriveCapacityRepository = hardDriveCapacityRepository
		this.hardDriveTypeRepository = hardDriveTypeRepository
		this.operatingSystemRepository = operatingSystemRepository
		this.operatingSystemArqRepository = operatingSystemArqRepository
		this.statusRepository = statusRepository
		this.locationRepository = locationRepository
		this.employeeRepository = employeeRepository
		this.modelSeriesRepository = modelSeriesRepository
		this.eventBus = eventBus
		this.devicePeripheralSyncService = new DevicePeripheralSyncService({
			deviceRepository,
			locationRepository,
			modelSeriesRepository,
			eventBus
		})
		this.userAuthorizationService = userAuthorizationService
	}

	async run({
		id,
		params,
		user,
		suppressSecurityAlert
	}: {
		id: Primitives<DeviceId>
		params: Partial<DeviceParams>
		user?: JwtPayloadUser
		suppressSecurityAlert?: boolean
	}): Promise<void> {
		if (!user?.sub) {
			throw new InvalidArgumentError('User is required to perform this action.')
		}
		// ID del dispositivo a actualizar normalizado como primitivo a través del Value Object
		const deviceId = new DeviceId(id).value
		// DTO crudo recuperado desde la base de datos / repositorio
		const device = await this.deviceRepository.findById(deviceId)

		if (!device) {
			throw new DeviceDoesNotExistError(id)
		}

		// Control de concurrencia optimista opcional si el cliente envía `version`
		if (params.version !== undefined && Number(params.version) !== (device.version ?? 0)) {
			throw new OptimisticConcurrencyError()
		}

		// Validación ABAC de categoría actual y categoría destino (si cambia)
		await this.userAuthorizationService?.ensureCategoryAccess(user, device.categoryId)
		if (params.categoryId !== undefined && params.categoryId !== device.categoryId) {
			await this.userAuthorizationService?.ensureCategoryAccess(user, params.categoryId)
		}

		// Instancia de dominio reconstruida (puede ser Device, DeviceComputer o DeviceHardDrive)
		const deviceEntity = await DeviceFactory.fromPrimitives(device)
		// Copia mutable de params para aplicar herencias (employeeId/locationId) sin mutar el objeto original
		const effectiveParams: Partial<DeviceParams> = { ...params }
		// Datos del equipo padre resumidos para validar reglas de consistencia
		let parentDevice: ParentDeviceValidationData | null = null

		// ID de padre resultante: si viene explícito en params (incluso null), manda; si no, conserva el actual
		const effectiveParentId =
			effectiveParams.parentDeviceId !== undefined
				? effectiveParams.parentDeviceId
				: deviceEntity.parentDeviceValue

		if (effectiveParentId) {
			// DTO completo del dispositivo padre consultado en repositorio
			const parentDto = await this.deviceRepository.findById(effectiveParentId)
			if (!parentDto) {
				throw new ParentDeviceDoesNotExistError(effectiveParentId)
			}
			parentDevice = parentDto

			if (effectiveParams.parentDeviceId !== undefined) {
				// Al asignar o cambiar de PC padre, el periférico hereda empleado y ubicación
				// Se está asignando o cambiando de padre: el hijo hereda empleado y ubicación de la PC padre
				effectiveParams.employeeId = parentDto.employeeId
				effectiveParams.locationId = parentDto.locationId
			} else {
				// El hijo ya tenía padre y no cambia parentDeviceId: detecta si intentan cambiar empleado manualmente
				const changesEmployeeManually =
					effectiveParams.employeeId !== undefined && effectiveParams.employeeId !== parentDto.employeeId
				// Detecta si intentan cambiar ubicación manualmente mientras sigue vinculado al padre
				const changesLocationManually =
					effectiveParams.locationId !== undefined && effectiveParams.locationId !== parentDto.locationId

				if (changesEmployeeManually || changesLocationManually) {
					throw new InvalidArgumentError(
						'Este periférico está asignado a una computadora. Desvincúlalo primero o actualiza la computadora padre.'
					)
				}
			}
		}

		// Arreglo de promesas de validación (existencia y unicidad) que se ejecutan en paralelo
		const validations: Promise<void>[] = []

		// 1. Validar campos base (si cambiaron)
		this.validateBaseFields(deviceEntity, effectiveParams, validations)

		// 2. Validar campos específicos (si cambiaron)
		if (deviceEntity instanceof DeviceComputer) {
			this.validateComputerFields(deviceEntity, effectiveParams as Partial<DeviceComputerParams>, validations)
		} else if (deviceEntity instanceof DeviceHardDrive) {
			this.validateHardDriveFields(deviceEntity, effectiveParams as Partial<DeviceHardDriveParams>, validations)
		}

		// 3. Ejecutar validaciones y obtener contexto en paralelo
		// context: datos externos necesarios para validar reglas de negocio (typeOfSite, generic, parentDevice)
		const [context] = await Promise.all([
			this.getValidationContext(deviceEntity, effectiveParams, parentDevice),
			Promise.all(validations)
		])

		// 4. Actualizar entidad (Síncrono y Puro)
		// oldDeviceEntity: fotografía previa de la entidad antes de aplicar los cambios (para auditoría y eventos)
		const oldDeviceEntity = structuredClone(deviceEntity.toPrimitives())
		// changes: lista de campos modificados con su valor anterior y nuevo
		const changes = deviceEntity.update(effectiveParams, context, this.deviceConsistencyValidator)

		const restrictedFields = new Set(['serial', 'categoryId', 'brandId', 'modelId'])
		if (this.userAuthorizationService && changes.some(change => restrictedFields.has(change.field))) {
			const canEditImmutable = await this.userAuthorizationService.hasPermission(
				user,
				PERMISSIONS.DEVICES.EDIT_IMMUTABLE_FIELDS
			)
			if (!canEditImmutable) {
				throw new ForbiddenError(
					'No tienes permiso para modificar campos críticos del equipo (serial, categoría, marca o modelo).'
				)
			}
		}

		const changeFields = new Set(changes.map(change => change.field))
		const parentContextChanged =
			changeFields.has('employeeId') || changeFields.has('locationId') || changeFields.has('statusId')

		if (
			changeFields.has('categoryId') &&
			COMPUTER_CATEGORIES.includes(oldDeviceEntity.categoryId) &&
			!COMPUTER_CATEGORIES.includes(deviceEntity.categoryValue) &&
			effectiveParams.peripheralIds === undefined
		) {
			const existingChildren = await this.deviceRepository.findByParentDeviceId(deviceEntity.idValue)
			if (existingChildren.length > 0) {
				throw new InvalidArgumentError(
					'No se puede cambiar la categoría de un equipo mientras tenga periféricos asignados.'
				)
			}
		}

		// 5. Preparar sincronización de periféricos (peripheralIds explícitos o cascada por cambio de contexto)
		const preparedPeripherals = await this.devicePeripheralSyncService.prepareSync({
			parentEntity: deviceEntity,
			parentLocationTypeOfSite: context.typeOfSite,
			peripheralIds: effectiveParams.peripheralIds,
			syncExistingChildren: parentContextChanged
		})

		// 6. Persistir padre (si cambió) y periféricos de forma atómica, luego publicar eventos
		let parentPayload: (ReturnType<Device['toPrimitives']> & { version?: number }) | null = null
		let parentEvents: ReturnType<Device['pullDomainEvents']> = []
		if (changes.length > 0) {
			deviceEntity.registerUpdateEvent({
				changes,
				newEntity: deviceEntity.toPrimitives(),
				oldEntity: oldDeviceEntity
			})
			parentPayload = {
				...deviceEntity.toPrimitives(),
				version: device.version ?? 0
			}
			parentEvents = deviceEntity.pullDomainEvents()
			parentEvents.forEach(event =>
				Object.assign(event, {
					userId: user.sub,
					...(suppressSecurityAlert ? { suppressSecurityAlert: true } : {})
				})
			)
		}

		let peripheralEvents: Awaited<ReturnType<DevicePeripheralSyncService['commitSync']>> = []
		if (preparedPeripherals.length > 0 && this.deviceRepository.runInTransaction) {
			peripheralEvents = await this.deviceRepository.runInTransaction(async transaction => {
				if (parentPayload) {
					await this.deviceRepository.save(parentPayload, transaction)
				}
				return this.devicePeripheralSyncService.commitSync({
					preparedUpdates: preparedPeripherals,
					userId: user.sub,
					transaction,
					deferEvents: true
				})
			})
		} else {
			if (parentPayload) {
				await this.deviceRepository.save(parentPayload)
			}
			await this.devicePeripheralSyncService.commitSync({
				preparedUpdates: preparedPeripherals,
				userId: user.sub
			})
		}

		if (peripheralEvents.length > 0) {
			await this.eventBus.publish(peripheralEvents)
		}

		if (parentEvents.length > 0) {
			await this.eventBus.publish(parentEvents)
		}
	}

	private validateBaseFields(
		deviceEntity: Device,
		params: Partial<DeviceParams>,
		validations: Promise<void>[]
	): void {
		const { serial, activo, statusId, employeeId } = params

		// 1. Validaciones de Infraestructura (Existencia y Unicidad)
		if (statusId && statusId !== deviceEntity.statusValue) {
			// statusChecker: verifica que el nuevo estado exista en el catálogo
			const statusChecker = new StatusExistenceChecker(this.statusRepository)
			validations.push(statusChecker.ensureExist(statusId))
		}

		if (activo && activo !== deviceEntity.activoValue) {
			// activoChecker: verifica que el código de activo no esté duplicado en otro dispositivo
			const activoChecker = new DeviceActivoUniquenessChecker(this.deviceRepository)
			validations.push(activoChecker.ensureUnique(activo, deviceEntity.idValue))
		}

		const effectiveSerial = serial !== undefined ? serial : deviceEntity.serialValue
		const effectiveBrandId = params.brandId ?? deviceEntity.brandValue
		const effectiveCategoryId = params.categoryId ?? deviceEntity.categoryValue
		const serialScopeChanged =
			(serial !== undefined && serial !== deviceEntity.serialValue) ||
			(params.brandId !== undefined && params.brandId !== deviceEntity.brandValue) ||
			(params.categoryId !== undefined && params.categoryId !== deviceEntity.categoryValue)

		if (serialScopeChanged && effectiveSerial) {
			// deviceChecker: verifica unicidad del serial dentro de la combinación marca + categoría destino
			const deviceChecker = new DeviceSerialUniquenessChecker(this.deviceRepository)
			validations.push(
				deviceChecker.ensureUnique({
					serial: effectiveSerial,
					brandId: effectiveBrandId,
					categoryId: effectiveCategoryId,
					excludeId: deviceEntity.idValue
				})
			)
		}

		if (employeeId && employeeId !== deviceEntity.employeeValue) {
			// employeeChecker: verifica que el empleado asignado exista
			const employeeChecker = new EmployeeExistenceChecker(this.employeeRepository)
			validations.push(employeeChecker.ensureExist(employeeId))
		}
	}

	private validateComputerFields(
		entity: DeviceComputer,
		params: Partial<DeviceComputerParams>,
		validations: Promise<void>[]
	): void {
		if (params.computerName && params.computerName !== entity.computerNameValue) {
			// checker: valida que el nombre de equipo (hostname) sea único
			const checker = new ComputerNameUniquenessChecker(this.deviceRepository)
			validations.push(checker.ensureUnique(params.computerName, entity.idValue))
		}
		if (params.processorId && params.processorId !== entity.processorValue) {
			// checker: valida existencia del procesador seleccionado
			const checker = new ProcessorExistenceChecker(this.processorRepository)
			validations.push(checker.ensureExist(params.processorId))
		}
		if (params.hardDriveCapacityId && params.hardDriveCapacityId !== entity.hardDriveCapacityValue) {
			// checker: valida existencia de la capacidad de disco
			const checker = new HardDriveCapacityExistenceChecker(this.hardDriveCapacityRepository)
			validations.push(checker.ensureExist(params.hardDriveCapacityId))
		}
		if (params.hardDriveTypeId && params.hardDriveTypeId !== entity.hardDriveTypeValue) {
			// checker: valida existencia del tipo de disco (HDD, SSD, NVMe, etc.)
			const checker = new HardDriveTypeExistenceChecker(this.hardDriveTypeRepository)
			validations.push(checker.ensureExist(params.hardDriveTypeId))
		}
		if (params.operatingSystemId && params.operatingSystemId !== entity.operatingSystemValue) {
			// checker: valida existencia del sistema operativo
			const checker = new OperatingSystemExistenceChecker(this.operatingSystemRepository)
			validations.push(checker.ensureExist(params.operatingSystemId))
		}
		if (params.operatingSystemArqId && params.operatingSystemArqId !== entity.operatingSystemArqValue) {
			// checker: valida existencia de la arquitectura del sistema operativo
			const checker = new OperatingSystemArqExistenceChecker(this.operatingSystemArqRepository)
			validations.push(checker.ensureExist(params.operatingSystemArqId))
		}
	}

	private validateHardDriveFields(
		entity: DeviceHardDrive,
		params: Partial<DeviceHardDriveParams>,
		validations: Promise<void>[]
	): void {
		if (params.hardDriveCapacityId && params.hardDriveCapacityId !== entity.hardDriveCapacityValue) {
			// checker: valida existencia de la capacidad de disco en dispositivos tipo disco duro
			const checker = new HardDriveCapacityExistenceChecker(this.hardDriveCapacityRepository)
			validations.push(checker.ensureExist(params.hardDriveCapacityId))
		}
		if (params.hardDriveTypeId && params.hardDriveTypeId !== entity.hardDriveTypeValue) {
			// checker: valida existencia del tipo de disco en dispositivos tipo disco duro
			const checker = new HardDriveTypeExistenceChecker(this.hardDriveTypeRepository)
			validations.push(checker.ensureExist(params.hardDriveTypeId))
		}
	}

	private async getValidationContext(
		deviceEntity: Device,
		params: Partial<DeviceParams>,
		parentDevice: ParentDeviceValidationData | null
	): Promise<DeviceUpdateContext> {
		const { locationId, modelId, categoryId, brandId } = params
		// typeOfSite: tipo de sede/ubicación (ej. oficina, agencia, almacén) para validar coherencia con el estado
		let typeOfSite: Primitives<TypeOfSiteId> | null = null
		if (locationId && locationId !== deviceEntity.locationValue) {
			// locationChecker: confirma que la nueva ubicación exista
			const locationChecker = new LocationExistenceChecker(this.locationRepository)
			await locationChecker.ensureExist(locationId)
			// location: entidad/DTO de la nueva ubicación para leer su typeOfSiteId
			const location = await this.locationRepository.findById(locationId)
			typeOfSite = location?.typeOfSiteId ?? null
		} else if (deviceEntity.locationValue) {
			// location: ubicación actual del dispositivo cuando no se modifica locationId
			const location = await this.locationRepository.findById(deviceEntity.locationValue)
			typeOfSite = location?.typeOfSiteId ?? null
		}

		// generic: indica si el modelo/serie es genérico (permite o no omitir serial según regla de negocio)
		let generic: Primitives<Generic>
		if (modelId && modelId !== deviceEntity.modelSeriesValue) {
			// modelSeriesChecker: valida existencia del nuevo modelo y su relación con marca/categoría
			const modelSeriesChecker = new ModelSeriesExistenceChecker(this.modelSeriesRepository)
			// modelData: datos del modelo nuevo consultado
			const modelData = await modelSeriesChecker.ensureExist({
				modelSeriesId: modelId,
				brandId,
				categoryId
			})
			generic = modelData?.generic ?? true
		} else {
			// modelData: datos del modelo actual cuando no cambia modelId
			const modelData = await this.modelSeriesRepository.findById(deviceEntity.modelSeriesValue)
			generic = modelData?.generic ?? true
		}

		return { typeOfSite, generic: generic ?? true, parentDevice }
	}
}

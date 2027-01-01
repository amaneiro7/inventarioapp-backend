import { TypeOfSiteList } from '../../../../Location/TypeOfSite/domain/TypeOfSiteList'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { CategoryValues } from '../../../../Category/Category/domain/CategoryOptions'
import { type StatusOptionKey, StatusOptions, statusOptionsName } from '../../../Status/domain/StatusOptions'
import type { TypeOfSiteId } from '../../../../Location/TypeOfSite/domain/valueObject/TypeOfSiteId'
import type { Generic } from '../../../../ModelSeries/ModelSeries/domain/valueObject/Generic'
import type { Primitives } from '../../../../Shared/domain/value-object/Primitives'
import type { Device } from '../entity/Device'
import type { CategoryId } from '../../../../Category/Category/domain/valueObject/CategoryId'
import type { StatusId } from '../../../Status/domain/valueObject/StatusId'
import type { EmployeeId } from '../../../../employee/Employee/domain/valueObject/EmployeeId'
import type { LocationId } from '../../../../Location/Location/domain/valueObject/LocationId'
import type { DeviceId } from '../valueObject/DeviceId'

export interface ParentDeviceValidationData {
	id: Primitives<DeviceId>
	categoryId: Primitives<CategoryId>
	statusId: Primitives<StatusId>
	employeeId?: Primitives<EmployeeId> | null
	locationId?: Primitives<LocationId> | null
}

export const COMPUTER_CATEGORIES: string[] = [
	CategoryValues.COMPUTADORAS,
	CategoryValues.SERVIDORES,
	CategoryValues.LAPTOPS,
	CategoryValues.ALLINONE
]

export const PERIPHERAL_CATEGORIES: string[] = [
	CategoryValues.MONITORES,
	CategoryValues.TELEVISORES,
	CategoryValues.FINANCIERASPRINTER,
	CategoryValues.LASERPRINTER,
	CategoryValues.INKPRINTER,
	CategoryValues.MFP,
	CategoryValues.KEYBOARD,
	CategoryValues.MOUSE,
	CategoryValues.WEBCAM,
	CategoryValues.DOCKING,
	CategoryValues.MIC,
	CategoryValues.CORNETAS,
	CategoryValues.LAPIZOPTICO,
	CategoryValues.CONVERTIDORVGAHDMI,
	CategoryValues.CABLEUSB,
	CategoryValues.CAMARAS
]

export const BLOCKED_PARENT_STATUSES: string[] = [
	StatusOptions.INALMACEN,
	StatusOptions.PORDESINCORPORAR,
	StatusOptions.DESINCORPORADO
]

export const BLOCKED_CHILD_STATUSES: string[] = [
	StatusOptions.INALMACEN,
	StatusOptions.PORDESINCORPORAR,
	StatusOptions.DESINCORPORADO
]

export class DeviceConsistencyValidator {
	public validate({
		device,
		typeOfSite,
		generic,
		parentDevice = null
	}: {
		device: Device
		typeOfSite: Primitives<TypeOfSiteId> | null
		generic: Primitives<Generic>
		parentDevice?: ParentDeviceValidationData | null
	}): void {
		this.validateParentDeviceConsistency({ device, parentDevice })
		this.validateSerialRequirement({ device, generic })
		this.validateEmployeeAssignment({ device })
		this.validateLocationConsistency({ device, typeOfSite })
		this.validateStockNumber({ device })
	}

	private validateParentDeviceConsistency({
		device,
		parentDevice
	}: {
		device: Device
		parentDevice?: ParentDeviceValidationData | null
	}): void {
		const parentId = device.parentDeviceValue
		if (!parentId) return

		if (parentId === device.idValue) {
			throw new InvalidArgumentError('Un dispositivo no puede ser padre de sí mismo.')
		}
		if (COMPUTER_CATEGORIES.includes(device.categoryValue)) {
			throw new InvalidArgumentError('Una computadora no puede estar asignada como periférico de otro equipo.')
		}
		if (!PERIPHERAL_CATEGORIES.includes(device.categoryValue)) {
			throw new InvalidArgumentError('La categoría del dispositivo no está permitida como periférico.')
		}
		if (BLOCKED_CHILD_STATUSES.includes(device.statusValue)) {
			throw new InvalidArgumentError(
				'Un dispositivo en almacén, por desincorporar o desincorporado no puede estar asignado a una computadora.'
			)
		}
		if (!parentDevice) {
			throw new InvalidArgumentError(`No se encontraron datos del dispositivo padre <${parentId}> para validar.`)
		}
		if (!COMPUTER_CATEGORIES.includes(parentDevice.categoryId)) {
			throw new InvalidArgumentError(
				'El dispositivo padre debe ser una computadora, laptop, servidor o all-in-one.'
			)
		}
		if (BLOCKED_PARENT_STATUSES.includes(parentDevice.statusId)) {
			throw new InvalidArgumentError(
				'No se pueden asignar periféricos a un equipo en almacén, por desincorporar o desincorporado.'
			)
		}
		if (parentDevice.employeeId !== undefined && device.employeeValue !== parentDevice.employeeId) {
			throw new InvalidArgumentError('El empleado asignado al periférico debe coincidir con el del equipo padre.')
		}
		if (parentDevice.locationId !== undefined && device.locationValue !== parentDevice.locationId) {
			throw new InvalidArgumentError('La ubicación del periférico debe coincidir con la del equipo padre.')
		}
	}

	/**
	 * @private
	 * @method isSerialCanBeNull
	 * @description Checks if the serial number can be null based on whether the model is generic.
	 * @param {{ generic: Primitives<Generic>; serial: Primitives<DeviceSerial> }} params The parameters for the check.
	 * @throws {InvalidArgumentError} If the serial is null for a non-generic model.
	 */
	private validateSerialRequirement({ device, generic }: { device: Device; generic: Primitives<Generic> }): void {
		if (!generic && !device.serialValue) {
			throw new InvalidArgumentError('El serial es obligatorio para modelos no genéricos.')
		}
	}

	/**
	 * @private
	 * @method validateLocationConsistency
	 * @description Validates that the device's location type matches its status.
	 * @param {{ device: Device; typeOfSite: Primitives<TypeOfSiteId> | null }} params
	 * @throws {InvalidArgumentError} If the location type is incompatible with the device status.
	 */
	private validateLocationConsistency({
		device,
		typeOfSite
	}: {
		device: Device
		typeOfSite: Primitives<TypeOfSiteId> | null
	}): void {
		const status = device.statusValue
		const isInUse =
			status === StatusOptions.INUSE ||
			status === StatusOptions.PRESTAMO ||
			status === StatusOptions.CONTINGENCIA ||
			status === StatusOptions.GUARDIA ||
			status === StatusOptions.DISPONIBLE ||
			status === StatusOptions.JORNADA
		const isStorage = status === StatusOptions.INALMACEN

		if (isInUse && typeOfSite === TypeOfSiteList.ALMACEN) {
			throw new InvalidArgumentError('Un dispositivo en uso no puede estar ubicado en un almacén.')
		}
		if (isStorage && typeOfSite !== TypeOfSiteList.ALMACEN) {
			throw new InvalidArgumentError(
				'Un dispositivo con estatus "En Almacén" solo puede estar ubicado en un almacén.'
			)
		}
		if (status === StatusOptions.DESINCORPORADO && device.locationValue !== null) {
			throw new InvalidArgumentError('Un dispositivo desincorporado no puede tener una ubicación asignada.')
		}
	}

	/**
	 * @private
	 * @method validateEmployeeAssignment
	 * @description Validates that the employee assignment matches the device status.
	 * @param {{ device: Device }} params
	 * @throws {InvalidArgumentError} If the employee assignment is incompatible with the device status.
	 */
	private validateEmployeeAssignment({ device }: { device: Device }): void {
		const employee = device.employeeValue
		const status = device.statusValue

		const isAssignedStatus =
			status === StatusOptions.PRESTAMO ||
			status === StatusOptions.CONTINGENCIA ||
			status === StatusOptions.GUARDIA
		const isUnassignedStatus = status === StatusOptions.DISPONIBLE || status === StatusOptions.JORNADA
		const isStorageStatus =
			status === StatusOptions.INALMACEN ||
			status === StatusOptions.PORDESINCORPORAR ||
			status === StatusOptions.DESINCORPORADO

		const statusName = statusOptionsName[status as StatusOptionKey] ?? ''

		if (isAssignedStatus && employee === null) {
			throw new InvalidArgumentError(
				`Un dispositivo con estatus '${statusName}' debe estar asignado a un empleado.`
			)
		}
		if (isUnassignedStatus && employee !== null) {
			throw new InvalidArgumentError(
				`Un dispositivo con estatus '${statusName}' no puede tener un empleado asignado.`
			)
		}
		if (isStorageStatus && employee !== null) {
			throw new InvalidArgumentError(
				'Un dispositivo en almacén o desincorporado no puede tener un empleado asignado.'
			)
		}
	}

	private validateStockNumber({ device }: { device: Device }): void {
		const stockNumber = device.stockNumberValue
		const status = device.statusValue

		const inStorage = status === StatusOptions.INALMACEN || status === StatusOptions.PORDESINCORPORAR

		if (stockNumber !== null && !inStorage) {
			throw new InvalidArgumentError(
				'Un dispositivo solo puede tener número de stock si está en almacén o por desincorporar.'
			)
		}
	}
}

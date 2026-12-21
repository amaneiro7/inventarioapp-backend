import { AggregateRoot } from '../../../Shared/domain/AggregateRoot'
import { HistoryId } from '../valueObject/HistoryId'
import { DeviceId } from '../../../Device/Device/domain/valueObject/DeviceId'
import { UserId } from '../../../User/user/domain/valueObject/UserId'
import { EmployeeId } from '../../../employee/Employee/domain/valueObject/EmployeeId'
import { CreatedAt } from '../valueObject/CreatedAt'
import { Action, ActionType } from '../valueObject/HistoryAction'
import { HistoryEntityId } from '../valueObject/HistoryEntityId'
import { HistoryEntityType, type HistoryEntityTypeValue, historyEntityTypes } from '../valueObject/HistoryEntityType'
import { type Primitives } from '../../../Shared/domain/value-object/Primitives'
import { type HistoryDto, type HistoryParams, type HistoryPrimitives } from './History.dto'
import { HistoryCreatedDomainEvent } from '../event/HistoryCreatedDomainEvent'

interface Cambio {
	oldValue: unknown
	newValue: unknown
}
/**
 * @class History
 * @description Represents a historical record of a change to an entity.
 */
export class History extends AggregateRoot {
	constructor(
		private readonly id: HistoryId,
		private readonly entityType: HistoryEntityType,
		private readonly entityId: HistoryEntityId,
		private readonly deviceId: DeviceId | null,
		private readonly userId: UserId | null,
		private readonly employeeId: EmployeeId | null,
		private readonly action: Action,
		private readonly oldData: Record<string, unknown>,
		private readonly newData: Record<string, unknown>,
		private readonly createdAt: CreatedAt
	) {
		super()
	}

	/**
	 * @description Factory method to create a new History instance.
	 * @param {HistoryParams} params - The data for the new history record.
	 * @returns {History} A new History object.
	 */
	static create(params: HistoryParams): History {
		const resolvedEntityType = params.entityType ?? historyEntityTypes.DEVICE
		const resolvedEntityId = params.entityId ?? params.deviceId ?? ''
		const resolvedDeviceId =
			params.deviceId ?? (resolvedEntityType === historyEntityTypes.DEVICE ? resolvedEntityId : null)

		const history = new History(
			HistoryId.random(),
			new HistoryEntityType(resolvedEntityType),
			new HistoryEntityId(resolvedEntityId),
			resolvedDeviceId ? new DeviceId(resolvedDeviceId) : null,
			params.userId ? new UserId(params.userId) : null,
			params.employeeId ? new EmployeeId(params.employeeId) : null,
			new Action(params.action),
			params.oldData,
			params.newData,
			new CreatedAt(params.createdAt)
		)
		history.record(
			new HistoryCreatedDomainEvent({
				aggregateId: history.idValue,
				history: history.toPrimitives()
			})
		)
		return history
	}

	/**
	 * @description Converts the History entity to its primitive representation.
	 * @returns {HistoryPrimitives} The plain object representation of the history.
	 */
	toPrimitives(): HistoryPrimitives {
		return {
			id: this.idValue,
			entityType: this.entityTypeValue,
			entityId: this.entityIdValue,
			deviceId: this.deviceValue,
			userId: this.userValue,
			employeeId: this.employeeValue,
			action: this.actionValue,
			oldData: this.oldDataValue,
			newData: this.newDataValue,
			createdAt: this.createdAtValue
		}
	}

	static fromPrimitives(primitives: HistoryDto): History {
		const resolvedEntityType = primitives.entityType ?? historyEntityTypes.DEVICE
		const resolvedEntityId = primitives.entityId ?? primitives.deviceId ?? primitives.id

		return new History(
			new HistoryId(primitives.id),
			new HistoryEntityType(resolvedEntityType),
			new HistoryEntityId(resolvedEntityId),
			primitives.deviceId ? new DeviceId(primitives.deviceId) : null,
			primitives.userId ? new UserId(primitives.userId) : null,
			primitives.employeeId ? new EmployeeId(primitives.employeeId) : null,
			new Action(primitives.action),
			primitives.oldData,
			primitives.newData,
			new CreatedAt(primitives.createdAt)
		)
	}

	get idValue(): Primitives<HistoryId> {
		return this.id.value
	}

	get entityTypeValue(): HistoryEntityTypeValue {
		return this.entityType.value
	}

	get entityIdValue(): string {
		return this.entityId.value
	}

	get deviceValue(): Primitives<DeviceId> | null {
		return this.deviceId?.value ?? null
	}

	get employeeValue(): Primitives<EmployeeId> | null {
		return this.employeeId?.value ?? null
	}

	get actionValue(): ActionType {
		return this.action.value
	}

	get createdAtValue(): Date {
		return this.createdAt.value
	}

	get userValue(): Primitives<UserId> | null {
		return this.userId?.value ?? null
	}

	get oldDataValue(): Record<string, unknown> {
		return this.oldData
	}

	get newDataValue(): Record<string, unknown> {
		return this.newData
	}

	/**
	 * @description Compares two data objects and returns a record of the fields that have changed.
	 * It normalizes values like null, undefined, and empty strings for accurate comparison.
	 * @param {Record<string, unknown>} newData - The new data object.
	 * @param {Record<string, unknown>} oldData - The old data object.
	 * @returns {Record<string, Cambio>} An object where keys are the changed field names and values contain the old and new values.
	 */
	public static compararDatos(
		newData: Record<string, unknown>,
		oldData: Record<string, unknown>
	): Record<string, Cambio> {
		const cambios: Record<string, Cambio> = {}
		const safeNewData = newData ?? {}
		const safeOldData = oldData ?? {}
		const allKeys = new Set([...Object.keys(safeNewData), ...Object.keys(safeOldData)])

		for (const key of allKeys) {
			const newVal = safeNewData[key]
			const oldVal = safeOldData[key]
			if (Array.isArray(newVal) && Array.isArray(oldVal)) {
				if (!History.arraysIguales(newVal, oldVal)) {
					cambios[key] = {
						oldValue: oldVal,
						newValue: newVal
					}
				}
			} else if (this.normalizarValor(newVal) !== this.normalizarValor(oldVal)) {
				cambios[key] = {
					oldValue: oldVal,
					newValue: newVal
				}
			}
		}

		return cambios
	}

	/**
	 * @description Normalizes a value to null if it is undefined, null, or an empty string.
	 * This ensures consistent comparison between different representations of "empty".
	 * @param {unknown} valor - The value to normalize.
	 * @returns {unknown | null} The normalized value.
	 * @private
	 */
	private static normalizarValor(valor: unknown): unknown | null {
		if (valor === undefined || valor === null || valor === '') {
			return null // Normaliza a null para la comparación
		}
		return valor
	}

	/**
	 * @description Compares two arrays for equality, using the normalization logic.
	 * @param {unknown[]} arr1 - The first array.
	 * @param {unknown[]} arr2 - The second array.
	 * @returns {boolean} True if the arrays are equal, false otherwise.
	 * @private
	 */
	private static arraysIguales(arr1: unknown[], arr2: unknown[]): boolean {
		if (!Array.isArray(arr1) || !Array.isArray(arr2)) {
			return false
		}

		if (arr1.length !== arr2.length) {
			return false
		}

		for (let i = 0; i < arr1.length; i++) {
			if (this.normalizarValor(arr1[i]) !== this.normalizarValor(arr2[i])) {
				return false
			}
		}

		return true
	}
}

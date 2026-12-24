import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../Shared/domain/value-object/StringValueObject'

export enum TaskVisibilityEnum {
	PRIVATE = 'privada',
	TEAM = 'equipo',
	ASSIGNED = 'asignada'
}

export class TaskVisibility extends StringValueObject {
	constructor(readonly value: TaskVisibilityEnum) {
		super(value)
		this.ensureIsValidVisibility(value)
	}

	private ensureIsValidVisibility(visibility: string): void {
		if (!Object.values(TaskVisibilityEnum).includes(visibility as TaskVisibilityEnum)) {
			throw new InvalidArgumentError(`<${visibility}> no es una visibilidad de tarea válida.`)
		}
	}
}

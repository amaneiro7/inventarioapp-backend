import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../Shared/domain/value-object/StringValueObject'

export enum TaskPriorityEnum {
	LOW = 'LOW',
	MEDIUM = 'MEDIUM',
	HIGH = 'HIGH',
	URGENT = 'URGENT'
}

export class TaskPriority extends StringValueObject {
	constructor(readonly value: TaskPriorityEnum) {
		super(value)
		this.ensureIsValid(value)
	}

	private ensureIsValid(priority: string): void {
		if (!Object.values(TaskPriorityEnum).includes(priority as TaskPriorityEnum)) {
			throw new InvalidArgumentError(`<${priority}> no es una prioridad de tarea válida.`)
		}
	}
}

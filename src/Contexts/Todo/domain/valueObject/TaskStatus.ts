import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../Shared/domain/value-object/StringValueObject'

export enum TaskStatusEnum {
	PENDING = 'pendiente',
	IN_PROGRESS = 'en_progreso',
	BLOCKED = 'bloqueada',
	DONE = 'completada',
	CANCELLED = 'cancelada',
	DELETED = 'eliminada'
}

export class TaskStatus extends StringValueObject {
	constructor(readonly value: TaskStatusEnum) {
		super(value)
		this.ensureIsValidStatus(value)
	}

	private ensureIsValidStatus(status: string): void {
		if (!Object.values(TaskStatusEnum).includes(status as TaskStatusEnum)) {
			throw new InvalidArgumentError(`<${status}> no es un estado de tarea válido.`)
		}
	}
}

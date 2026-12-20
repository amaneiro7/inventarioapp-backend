import { OperatingSystemDoesNotExistError } from '../domain/errors/OperatingSystemDoesNotExist'
import { OperatingSystemId } from '../domain/valueObject/OperatingSystemId'
import { type OperatingSystemDto } from '../domain/entity/OperatingSystem.dto'
import { type OperatingSystemRepository } from '../domain/repository/OperatingSystemRepository'

/**
 * @description Use case for retrieving a single OperatingSystem version entry by ID.
 */
export class OperatingSystemFinder {
	private readonly operatingSystemRepository: OperatingSystemRepository

	constructor({ operatingSystemRepository }: { operatingSystemRepository: OperatingSystemRepository }) {
		this.operatingSystemRepository = operatingSystemRepository
	}

	async run({ id }: { id: string }): Promise<OperatingSystemDto> {
		const validId = new OperatingSystemId(id).value
		const operatingSystem = await this.operatingSystemRepository.findById(validId)
		if (!operatingSystem) {
			throw new OperatingSystemDoesNotExistError(validId)
		}
		return operatingSystem
	}
}

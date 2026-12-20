import { SoftwareDoesNotExistError } from '../domain/errors/SoftwareErrors'
import { SoftwareId } from '../domain/valueObject/SoftwareId'
import { type SoftwareDto } from '../domain/entity/Software.dto'
import { type SoftwareRepository } from '../domain/repository/SoftwareRepository'

export class SoftwareFinder {
	private readonly softwareRepository: SoftwareRepository

	constructor({ softwareRepository }: { softwareRepository: SoftwareRepository }) {
		this.softwareRepository = softwareRepository
	}

	async run({ id }: { id: string }): Promise<SoftwareDto> {
		const validId = new SoftwareId(id).value
		const software = await this.softwareRepository.findById(validId)
		if (!software) {
			throw new SoftwareDoesNotExistError(validId)
		}
		return software
	}
}

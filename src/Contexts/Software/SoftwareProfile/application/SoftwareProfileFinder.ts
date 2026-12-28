import { SoftwareProfileDoesNotExistError } from '../domain/errors/SoftwareProfileErrors'
import { type SoftwareProfileDto } from '../domain/entity/SoftwareProfile.dto'
import { type SoftwareProfileRepository } from '../domain/repository/SoftwareProfileRepository'
import { SoftwareProfileId } from '../domain/valueObject/SoftwareProfileId'

export class SoftwareProfileFinder {
	private readonly softwareProfileRepository: SoftwareProfileRepository

	constructor({ softwareProfileRepository }: { softwareProfileRepository: SoftwareProfileRepository }) {
		this.softwareProfileRepository = softwareProfileRepository
	}

	async run({ id }: { id: string }): Promise<SoftwareProfileDto> {
		const validId = new SoftwareProfileId(id).value
		const profile = await this.softwareProfileRepository.findById(validId)
		if (!profile) {
			throw new SoftwareProfileDoesNotExistError(validId)
		}
		return profile
	}
}

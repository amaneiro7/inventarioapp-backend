import { SoftwareLicenseDoesNotExistError } from '../domain/errors/SoftwareLicenseErrors'
import { SoftwareLicenseId } from '../domain/valueObject/SoftwareLicenseId'
import { type SoftwareLicenseDto } from '../domain/entity/SoftwareLicense.dto'
import { type SoftwareLicenseRepository } from '../domain/repository/SoftwareLicenseRepository'

export class SoftwareLicenseFinder {
	private readonly softwareLicenseRepository: SoftwareLicenseRepository

	constructor({ softwareLicenseRepository }: { softwareLicenseRepository: SoftwareLicenseRepository }) {
		this.softwareLicenseRepository = softwareLicenseRepository
	}

	async run({ id }: { id: string }): Promise<SoftwareLicenseDto> {
		const validId = new SoftwareLicenseId(id).value
		const license = await this.softwareLicenseRepository.findById(validId)
		if (!license) {
			throw new SoftwareLicenseDoesNotExistError(validId)
		}
		return license
	}
}

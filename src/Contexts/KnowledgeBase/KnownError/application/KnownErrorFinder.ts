import { KnownErrorDoesNotExistError } from '../domain/errors/KnownErrorErrors'
import { KnownErrorId } from '../domain/valueObject/KnownErrorId'
import { type KnownErrorDto } from '../domain/entity/KnownError.dto'
import { type KnownErrorRepository } from '../domain/repository/KnownErrorRepository'

export class KnownErrorFinder {
	private readonly knownErrorRepository: KnownErrorRepository

	constructor({ knownErrorRepository }: { knownErrorRepository: KnownErrorRepository }) {
		this.knownErrorRepository = knownErrorRepository
	}

	async run({ id }: { id: string }): Promise<KnownErrorDto> {
		const validId = new KnownErrorId(id).value
		const knownError = await this.knownErrorRepository.findById(validId)
		if (!knownError) {
			throw new KnownErrorDoesNotExistError(validId)
		}
		return knownError
	}
}

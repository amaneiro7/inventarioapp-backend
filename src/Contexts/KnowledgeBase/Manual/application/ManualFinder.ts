import { ManualDoesNotExistError } from '../domain/errors/ManualErrors'
import { ManualId } from '../domain/valueObject/ManualId'
import { type ManualDto } from '../domain/entity/Manual.dto'
import { type ManualRepository } from '../domain/repository/ManualRepository'

export class ManualFinder {
	private readonly manualRepository: ManualRepository

	constructor({ manualRepository }: { manualRepository: ManualRepository }) {
		this.manualRepository = manualRepository
	}

	async run({ id }: { id: string }): Promise<ManualDto> {
		const validId = new ManualId(id).value
		const manual = await this.manualRepository.findById(validId)
		if (!manual) {
			throw new ManualDoesNotExistError(validId)
		}
		return manual
	}
}

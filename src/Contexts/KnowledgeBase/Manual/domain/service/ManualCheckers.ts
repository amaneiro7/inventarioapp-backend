import { ManualAlreadyExistError } from '../errors/ManualErrors'
import { type ManualRepository } from '../repository/ManualRepository'

export class ManualSlugUniquenessChecker {
	constructor(private readonly repository: ManualRepository) {}

	async ensureUnique(slug: string, excludeId?: string): Promise<void> {
		const existing = await this.repository.findBySlug(slug)
		if (existing && existing.id !== excludeId) {
			throw new ManualAlreadyExistError(slug)
		}
	}
}

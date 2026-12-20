import { KnownErrorAlreadyExistError } from '../errors/KnownErrorErrors'
import { type KnownErrorRepository } from '../repository/KnownErrorRepository'

export class KnownErrorCodeUniquenessChecker {
	constructor(private readonly repository: KnownErrorRepository) {}

	async ensureUnique(code: string, excludeId?: string): Promise<void> {
		const normalized = code.trim().toUpperCase()
		const existing = await this.repository.findByCode(normalized)
		if (existing && existing.id !== excludeId) {
			throw new KnownErrorAlreadyExistError(normalized)
		}
	}
}

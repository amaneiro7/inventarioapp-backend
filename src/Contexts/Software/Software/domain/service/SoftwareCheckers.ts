import { SoftwareDoesNotExistError, SoftwareAlreadyExistError } from '../errors/SoftwareErrors'
import { type SoftwareRepository } from '../repository/SoftwareRepository'

export class SoftwareExistenceChecker {
	constructor(private readonly repository: SoftwareRepository) {}

	async ensureExist(id: string): Promise<void> {
		const found = await this.repository.findById(id)
		if (!found) {
			throw new SoftwareDoesNotExistError(id)
		}
	}

	async ensureExistMany(ids: (string | null | undefined)[] | null | undefined): Promise<void> {
		if (!ids || ids.length === 0) return
		const uniqueIds = [...new Set(ids.filter((id): id is string => Boolean(id)))]
		if (uniqueIds.length === 0) return

		const found = await this.repository.findByIds(uniqueIds)
		if (found.length !== uniqueIds.length) {
			const foundIds = new Set(found.map(s => s.id))
			const missing = uniqueIds.filter(id => !foundIds.has(id))
			throw new SoftwareDoesNotExistError(missing.join(', '))
		}
	}
}

export class SoftwareNameUniquenessChecker {
	constructor(private readonly repository: SoftwareRepository) {}

	async ensureUnique(name: string, excludeId?: string): Promise<void> {
		const existing = await this.repository.findByName(name)
		if (existing && existing.id !== excludeId) {
			throw new SoftwareAlreadyExistError(name)
		}
	}
}

import { OperatingSystemFamilyDoesNotExistError } from '../errors/OperatingSystemFamilyDoesNotExist'
import { OperatingSystemFamilyId } from '../valueObject/OperatingSystemFamilyId'
import type { OperatingSystemFamilyRepository } from '../repository/OperatingSystemFamilyRepository'
import type { Primitives } from '../../../../../Shared/domain/value-object/Primitives'

export class OperatingSystemFamilyExistenceChecker {
	constructor(private readonly repository: OperatingSystemFamilyRepository) {}

	/**
	 * Ensures that one or more OperatingSystemFamilys exist in the repository.
	 * Ignores null or undefined values.
	 * @param {Primitives<OperatingSystemFamilyId> | null | undefined | (Primitives<OperatingSystemFamilyId> | null | undefined)[]} operatingSystemFamilyIds - The OperatingSystemFamily ID or IDs to check for existence.
	 * @returns {Promise<void>} A promise that resolves if all OperatingSystemFamilys exist.
	 * @throws {OperatingSystemFamilyDoesNotExistError} If any of the OperatingSystemFamilys do not exist.
	 */
	async ensureExist(
		operatingSystemFamilyIds:
			| Primitives<OperatingSystemFamilyId>
			| null
			| undefined
			| (Primitives<OperatingSystemFamilyId> | null | undefined)[]
	): Promise<void> {
		const ids = Array.isArray(operatingSystemFamilyIds) ? operatingSystemFamilyIds : [operatingSystemFamilyIds]
		const uniqueOperatingSystemFamilyIds = [...new Set(ids.filter(id => id !== null && id !== undefined))]
		if (uniqueOperatingSystemFamilyIds.length === 0) {
			return
		}

		const foundOperatingSystemFamilys = await this.repository.findByIds(uniqueOperatingSystemFamilyIds)
		if (foundOperatingSystemFamilys.length !== uniqueOperatingSystemFamilyIds.length) {
			const foundIds = new Set(foundOperatingSystemFamilys.map(c => c.id))
			const missingIds = uniqueOperatingSystemFamilyIds.filter(id => !foundIds.has(id))
			throw new OperatingSystemFamilyDoesNotExistError(missingIds.join(', '))
		}
	}
}

import type { Criteria } from '../../../../../Shared/domain/criteria/Criteria'
import type { ResponseDB } from '../../../../../Shared/domain/ResponseType'
import type { OperatingSystemFamilyDto } from '../entity/OperatingSystemFamily.dto'
import type { Primitives } from '../../../../../Shared/domain/value-object/Primitives'
import type { OperatingSystemFamilyId } from '../valueObject/OperatingSystemFamilyId'

/**
 * @abstract
 * @class OperatingSystemFamilyRepository
 * @description Defines the contract for data persistence operations related to the OperatingSystem entity.
 */
export abstract class OperatingSystemFamilyRepository {
	/**
	 * @abstract
	 * @method searchAll
	 * @description Retrieves a paginated list of operating systems.
	 * @param {Criteria} criteria The criteria for filtering and pagination.
	 * @returns {Promise<ResponseDB<OperatingSystemFamilyDto>>} A paginated response of operating system DTOs.
	 */
	abstract searchAll(criteria: Criteria): Promise<ResponseDB<OperatingSystemFamilyDto>>

	/**
	 * @abstract
	 * @method findById
	 * @description Finds a single operating system by its ID.
	 * @param {Primitives<OperatingSystemFamilyId>} id The ID of the OS to search for.
	 * @returns {Promise<OperatingSystemFamilyDto | null>} A promise that resolves to the DTO if found, or null otherwise.
	 */
	abstract findById(id: Primitives<OperatingSystemFamilyId>): Promise<OperatingSystemFamilyDto | null>
	abstract findByIds: (ids: Array<Primitives<OperatingSystemFamilyId>>) => Promise<OperatingSystemFamilyDto[]>
}

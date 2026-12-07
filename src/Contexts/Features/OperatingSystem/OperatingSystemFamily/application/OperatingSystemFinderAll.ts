import { GetAllBaseService } from '../../../../Shared/methods/getAll.abstract'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseService } from '../../../../Shared/domain/ResponseType'
import { type OperatingSystemFamilyDto } from '../domain/entity/OperatingSystemFamily.dto'
import { type OperatingSystemFamilyRepository } from '../domain/repository/OperatingSystemFamilyRepository'

/**
 * @description Use case for retrieving all OperatingSystemFamily entities.
 */
export class OperatingSystemFamilyFinderAll extends GetAllBaseService<OperatingSystemFamilyDto> {
	private readonly operatingSystemFamilyRepository: OperatingSystemFamilyRepository

	constructor({
		operatingSystemFamilyRepository
	}: {
		operatingSystemFamilyRepository: OperatingSystemFamilyRepository
	}) {
		super()
		this.operatingSystemFamilyRepository = operatingSystemFamilyRepository
	}

	/**
	 * @description Executes the process of finding all operating systems.
	 * @param {Criteria} criteria The criteria for filtering and pagination.
	 * @returns {Promise<ResponseService<OperatingSystemFamilyDto>>} A paginated response of operating systems.
	 */
	async run(criteria: Criteria): Promise<ResponseService<OperatingSystemFamilyDto>> {
		const { data, total } = await this.operatingSystemFamilyRepository.searchAll(criteria)

		return this.response({
			data,
			total,
			pageNumber: criteria.pageNumber,
			pageSize: criteria.pageSize
		})
	}
}

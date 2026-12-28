import { GetAllBaseService } from '../../../Shared/methods/getAll.abstract'
import { type Criteria } from '../../../Shared/domain/criteria/Criteria'
import { type ResponseService } from '../../../Shared/domain/ResponseType'
import { type SoftwareProfileDto } from '../domain/entity/SoftwareProfile.dto'
import { type SoftwareProfileRepository } from '../domain/repository/SoftwareProfileRepository'

export class SoftwareProfileFinderAll extends GetAllBaseService<SoftwareProfileDto> {
	private readonly softwareProfileRepository: SoftwareProfileRepository

	constructor({ softwareProfileRepository }: { softwareProfileRepository: SoftwareProfileRepository }) {
		super()
		this.softwareProfileRepository = softwareProfileRepository
	}

	async run(criteria: Criteria): Promise<ResponseService<SoftwareProfileDto>> {
		const { data, total } = await this.softwareProfileRepository.searchAll(criteria)
		return this.response({
			data,
			total,
			pageSize: criteria.pageSize,
			pageNumber: criteria.pageNumber
		})
	}
}

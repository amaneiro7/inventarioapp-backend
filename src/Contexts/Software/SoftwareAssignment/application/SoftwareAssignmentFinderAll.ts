import { GetAllBaseService } from '../../../Shared/methods/getAll.abstract'
import { type Criteria } from '../../../Shared/domain/criteria/Criteria'
import { type ResponseService } from '../../../Shared/domain/ResponseType'
import { type SoftwareAssignmentDto } from '../domain/entity/SoftwareAssignment.dto'
import { type SoftwareAssignmentRepository } from '../domain/repository/SoftwareAssignmentRepository'

export class SoftwareAssignmentFinderAll extends GetAllBaseService<SoftwareAssignmentDto> {
	private readonly softwareAssignmentRepository: SoftwareAssignmentRepository

	constructor({ softwareAssignmentRepository }: { softwareAssignmentRepository: SoftwareAssignmentRepository }) {
		super()
		this.softwareAssignmentRepository = softwareAssignmentRepository
	}

	async run(criteria: Criteria): Promise<ResponseService<SoftwareAssignmentDto>> {
		const { data, total } = await this.softwareAssignmentRepository.searchAll(criteria)
		return this.response({
			data,
			total,
			pageNumber: criteria.pageNumber,
			pageSize: criteria.pageSize
		})
	}
}

import { GetAllBaseService } from '../../../Shared/methods/getAll.abstract'
import { type Criteria } from '../../../Shared/domain/criteria/Criteria'
import { type ResponseService } from '../../../Shared/domain/ResponseType'
import { type SoftwareDto } from '../domain/entity/Software.dto'
import { type SoftwareRepository } from '../domain/repository/SoftwareRepository'

export class SoftwareFinderAll extends GetAllBaseService<SoftwareDto> {
	private readonly softwareRepository: SoftwareRepository

	constructor({ softwareRepository }: { softwareRepository: SoftwareRepository }) {
		super()
		this.softwareRepository = softwareRepository
	}

	async run(criteria: Criteria): Promise<ResponseService<SoftwareDto>> {
		const { data, total } = await this.softwareRepository.searchAll(criteria)
		return this.response({
			data,
			total,
			pageNumber: criteria.pageNumber,
			pageSize: criteria.pageSize
		})
	}
}

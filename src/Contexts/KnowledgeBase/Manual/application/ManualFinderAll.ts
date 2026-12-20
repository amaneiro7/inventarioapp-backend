import { GetAllBaseService } from '../../../Shared/methods/getAll.abstract'
import { type Criteria } from '../../../Shared/domain/criteria/Criteria'
import { type ResponseService } from '../../../Shared/domain/ResponseType'
import { type ManualDto } from '../domain/entity/Manual.dto'
import { type ManualRepository } from '../domain/repository/ManualRepository'

export class ManualFinderAll extends GetAllBaseService<ManualDto> {
	private readonly manualRepository: ManualRepository

	constructor({ manualRepository }: { manualRepository: ManualRepository }) {
		super()
		this.manualRepository = manualRepository
	}

	async run(criteria: Criteria): Promise<ResponseService<ManualDto>> {
		const { data, total } = await this.manualRepository.searchAll(criteria)
		return this.response({
			data,
			total,
			pageNumber: criteria.pageNumber,
			pageSize: criteria.pageSize
		})
	}
}

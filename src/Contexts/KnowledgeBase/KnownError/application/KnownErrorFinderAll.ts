import { GetAllBaseService } from '../../../Shared/methods/getAll.abstract'
import { type Criteria } from '../../../Shared/domain/criteria/Criteria'
import { type ResponseService } from '../../../Shared/domain/ResponseType'
import { type KnownErrorDto } from '../domain/entity/KnownError.dto'
import { type KnownErrorRepository } from '../domain/repository/KnownErrorRepository'

export class KnownErrorFinderAll extends GetAllBaseService<KnownErrorDto> {
	private readonly knownErrorRepository: KnownErrorRepository

	constructor({ knownErrorRepository }: { knownErrorRepository: KnownErrorRepository }) {
		super()
		this.knownErrorRepository = knownErrorRepository
	}

	async run(criteria: Criteria): Promise<ResponseService<KnownErrorDto>> {
		const { data, total } = await this.knownErrorRepository.searchAll(criteria)
		return this.response({
			data,
			total,
			pageNumber: criteria.pageNumber,
			pageSize: criteria.pageSize
		})
	}
}

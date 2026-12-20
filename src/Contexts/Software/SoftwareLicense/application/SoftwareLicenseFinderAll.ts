import { GetAllBaseService } from '../../../Shared/methods/getAll.abstract'
import { type Criteria } from '../../../Shared/domain/criteria/Criteria'
import { type ResponseService } from '../../../Shared/domain/ResponseType'
import { type SoftwareLicenseDto } from '../domain/entity/SoftwareLicense.dto'
import { type SoftwareLicenseRepository } from '../domain/repository/SoftwareLicenseRepository'

export class SoftwareLicenseFinderAll extends GetAllBaseService<SoftwareLicenseDto> {
	private readonly softwareLicenseRepository: SoftwareLicenseRepository

	constructor({ softwareLicenseRepository }: { softwareLicenseRepository: SoftwareLicenseRepository }) {
		super()
		this.softwareLicenseRepository = softwareLicenseRepository
	}

	async run(criteria: Criteria): Promise<ResponseService<SoftwareLicenseDto>> {
		const { data, total } = await this.softwareLicenseRepository.searchAll(criteria)
		return this.response({
			data,
			total,
			pageNumber: criteria.pageNumber,
			pageSize: criteria.pageSize
		})
	}
}

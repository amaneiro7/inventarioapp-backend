import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type UserAuthorizationService } from '../../../AccessControl/AccessPolicy/application/UserAuthorizationService'
import { type Criteria } from '../../../Shared/domain/criteria/Criteria'
import { type ResponseService } from '../../../Shared/domain/ResponseType'
import { GetAllBaseService } from '../../../Shared/methods/getAll.abstract'
import { type DeviceDto } from '../domain/dto/Device.dto'
import { type DeviceRepository } from '../domain/repository/DeviceRepository'

/**
 * @description Use case for retrieving all Device entities, with support for criteria-based filtering, sorting, and pagination.
 */
export class DevicesFinderAll extends GetAllBaseService<DeviceDto> {
	private readonly deviceRepository: DeviceRepository
	private readonly userAuthorizationService?: UserAuthorizationService

	constructor({
		deviceRepository,
		userAuthorizationService
	}: {
		deviceRepository: DeviceRepository
		userAuthorizationService?: UserAuthorizationService
	}) {
		super()
		this.deviceRepository = deviceRepository
		this.userAuthorizationService = userAuthorizationService
	}

	/**
	 * @description Executes the process of finding all devices based on the provided criteria.
	 * @param {Criteria} criteria The criteria object for filtering, sorting, and pagination.
	 * @param {JwtPayloadUser} [user] Optional authenticated user used for ABAC category scoping.
	 * @returns {Promise<ResponseService<DeviceDto>>} A promise that resolves to a paginated response containing Device DTOs.
	 */
	async run(criteria: Criteria, user?: JwtPayloadUser): Promise<ResponseService<DeviceDto>> {
		let scopedCriteria = criteria
		if (this.userAuthorizationService && user) {
			const scoped = await this.userAuthorizationService.scopeCriteriaByCategories(user, criteria)
			if (scoped.isEmpty) {
				return this.response({
					total: 0,
					data: [],
					pageNumber: criteria.pageNumber,
					pageSize: criteria.pageSize
				})
			}
			scopedCriteria = scoped.criteria
		}

		const { data, total } = await this.deviceRepository.searchAll(scopedCriteria)

		return this.response({
			total,
			data,
			pageNumber: scopedCriteria.pageNumber,
			pageSize: scopedCriteria.pageSize
		})
	}
}

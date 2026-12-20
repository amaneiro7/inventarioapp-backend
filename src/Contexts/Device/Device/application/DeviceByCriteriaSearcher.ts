import { GetAllBaseService } from '../../../Shared/methods/getAll.abstract'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type UserAuthorizationService } from '../../../AccessControl/AccessPolicy/application/UserAuthorizationService'
import { type Criteria } from '../../../Shared/domain/criteria/Criteria'
import { type ResponseService } from '../../../Shared/domain/ResponseType'
import { type DeviceDto } from '../domain/dto/Device.dto'
import { type DeviceRepository } from '../domain/repository/DeviceRepository'

/**
 * @description Use case for retrieving all Device entities that match a specific set of criteria.
 * This class extends a base service to provide a standardized way of handling criteria-based searches.
 */
export class DeviceSearchByCriteria extends GetAllBaseService<DeviceDto> {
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
	 * @description Executes the process of finding all devices that match the given criteria.
	 * @param {Criteria} criteria The criteria object for filtering, sorting, and pagination.
	 * @returns {Promise<ResponseService<DeviceDto>>} A promise that resolves to a paginated response containing Device DTOs.
	 */
	async run(criteria: Criteria, user?: JwtPayloadUser): Promise<ResponseService<DeviceDto>> {
		let scopedCriteria = criteria
		if (this.userAuthorizationService && user) {
			const scoped = await this.userAuthorizationService.scopeCriteriaByCategories(user, criteria)
			if (scoped.isEmpty) {
				return this.response({
					data: [],
					total: 0,
					pageSize: criteria.pageSize,
					pageNumber: criteria.pageNumber
				})
			}
			scopedCriteria = scoped.criteria
		}

		const { data, total } = await this.deviceRepository.matching(scopedCriteria)

		return this.response({
			data,
			total,
			pageSize: scopedCriteria.pageSize,
			pageNumber: scopedCriteria.pageNumber
		})
	}
}

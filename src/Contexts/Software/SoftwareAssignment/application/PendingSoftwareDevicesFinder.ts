import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type UserAuthorizationService } from '../../../AccessControl/AccessPolicy/application/UserAuthorizationService'
import { COMPUTER_CATEGORIES } from '../../../Device/Device/domain/service/DeviceConsistencyValidator'
import { StatusOptions } from '../../../Device/Status/domain/StatusOptions'
import { SoftwareTypeEnum } from '../../Software/domain/entity/Software.dto'
import {
	type PendingSoftwareDevicesResult,
	type SoftwareAssignmentRepository
} from '../domain/repository/SoftwareAssignmentRepository'

export interface PendingSoftwareDevicesInput {
	softwareId?: string | null
	softwareType?: SoftwareTypeEnum
	categoryIds?: string[]
	statusIds?: string[]
	locationId?: string | null
	search?: string | null
	page?: number
	pageSize?: number
	user?: JwtPayloadUser
}

/**
 * @class PendingSoftwareDevicesFinder
 * @description Returns active devices missing a target software (or software type, defaulting to ANTIVIRUS),
 * honoring the user's ABAC allowedCategoryIds scope.
 */
export class PendingSoftwareDevicesFinder {
	private readonly softwareAssignmentRepository: SoftwareAssignmentRepository
	private readonly userAuthorizationService: UserAuthorizationService

	constructor({
		softwareAssignmentRepository,
		userAuthorizationService
	}: {
		softwareAssignmentRepository: SoftwareAssignmentRepository
		userAuthorizationService: UserAuthorizationService
	}) {
		this.softwareAssignmentRepository = softwareAssignmentRepository
		this.userAuthorizationService = userAuthorizationService
	}

	async run(input: PendingSoftwareDevicesInput): Promise<PendingSoftwareDevicesResult> {
		const softwareType = input.softwareType ?? SoftwareTypeEnum.ANTIVIRUS
		const requestedCategories =
			input.categoryIds && input.categoryIds.length > 0 ? input.categoryIds : [...COMPUTER_CATEGORIES]
		const statusIds = input.statusIds && input.statusIds.length > 0 ? input.statusIds : [StatusOptions.INUSE]
		const page = Math.max(1, Number.isFinite(input.page) ? Math.floor(Number(input.page)) : 1)
		const rawPageSize = Number.isFinite(input.pageSize) ? Math.floor(Number(input.pageSize)) : 25
		const pageSize = Math.min(100, Math.max(1, rawPageSize))

		let effectiveCategories = requestedCategories
		if (input.user) {
			const scope = await this.userAuthorizationService.resolveScope(input.user)
			if (!scope.isAdmin && scope.allowedCategoryIds !== null) {
				const allowedSet = new Set(scope.allowedCategoryIds)
				effectiveCategories = requestedCategories.filter(categoryId => allowedSet.has(categoryId))
			}
		}

		return this.softwareAssignmentRepository.findDevicesMissingSoftware({
			softwareId: input.softwareId ?? null,
			softwareType,
			categoryIds: effectiveCategories,
			statusIds,
			locationId: input.locationId ?? null,
			search: input.search ?? null,
			page,
			pageSize
		})
	}
}

import { TotalChangeLastThreMonthsByCategoryRepository } from '../domain/repository/TotalChangeLastThreMonthsByCategoryRepository'
import { type HistoryDashboardDto } from '../domain/entity/HistoryDashboardDto'
import { type UserAuthorizationService } from '../../AccessControl/AccessPolicy/application/UserAuthorizationService'
import { type JwtPayloadUser } from '../../Auth/domain/service/GenerateToken'
import { PERMISSIONS } from '../../Shared/domain/permissions'

/**
 * @description Service to generate dashboard data related to history.
 */
export class HistoryDashboard {
	private readonly totalChangeLastThreMonthsByCategoryRepository: TotalChangeLastThreMonthsByCategoryRepository
	private readonly userAuthorizationService?: UserAuthorizationService

	constructor({
		totalChangeLastThreMonthsByCategoryRepository,
		userAuthorizationService
	}: {
		totalChangeLastThreMonthsByCategoryRepository: TotalChangeLastThreMonthsByCategoryRepository
		userAuthorizationService?: UserAuthorizationService
	}) {
		this.totalChangeLastThreMonthsByCategoryRepository = totalChangeLastThreMonthsByCategoryRepository
		this.userAuthorizationService = userAuthorizationService
	}

	/**
	 * @description Generates a summary of changes by category for the last three months, scoped by user RBAC/ABAC.
	 * @returns {Promise<HistoryDashboardDto>} The dashboard data.
	 */
	async run(user?: JwtPayloadUser): Promise<HistoryDashboardDto> {
		let allowedCategoryIds: string[] | null = null

		if (this.userAuthorizationService && user && !this.userAuthorizationService.isAdmin(user)) {
			const [permissionNames, scope] = await Promise.all([
				this.userAuthorizationService.getUserPermissionNames(user),
				this.userAuthorizationService.resolveScope(user)
			])

			const canReadDevices =
				permissionNames.has(PERMISSIONS.DEVICES.READ_LIST) || permissionNames.has(PERMISSIONS.DEVICES.READ)
			if (!canReadDevices) {
				return { lastThreeMonths: [] }
			}

			if (scope.allowedCategoryIds !== null) {
				if (scope.allowedCategoryIds.length === 0) {
					return { lastThreeMonths: [] }
				}
				allowedCategoryIds = scope.allowedCategoryIds
			}
		}

		const lastThreeMonths = await this.totalChangeLastThreMonthsByCategoryRepository.run({
			months: 2,
			allowedCategoryIds
		})
		return {
			lastThreeMonths
		}
	}
}

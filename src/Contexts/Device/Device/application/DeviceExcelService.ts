import { exportToExcel } from '../../../Shared/infrastructure/utils/ExcelExporter'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type UserAuthorizationService } from '../../../AccessControl/AccessPolicy/application/UserAuthorizationService'
import type { Criteria } from '../../../Shared/domain/criteria/Criteria'
import type { DeviceRepository } from '../domain/repository/DeviceRepository'

/**
 * @description Service for generating an Excel file (Buffer) containing device data based on specified criteria.
 */
export class DeviceExcelService {
	private readonly deviceRepository: DeviceRepository
	private readonly userAuthorizationService?: UserAuthorizationService

	constructor({
		deviceRepository,
		userAuthorizationService
	}: {
		deviceRepository: DeviceRepository
		userAuthorizationService?: UserAuthorizationService
	}) {
		this.deviceRepository = deviceRepository
		this.userAuthorizationService = userAuthorizationService
	}

	/**
	 * @description Executes the Excel file generation process.
	 * @param {Criteria} criteria The criteria object containing filters and orderings.
	 * @returns {Promise<Buffer>} A promise that resolves to a Buffer containing the Excel file data.
	 */
	async run(criteria: Criteria, user?: JwtPayloadUser): Promise<Buffer> {
		// Creamos un nuevo Criteria sin paginación (limit/offset) para descargar todo
		let criteriaAll = criteria.withoutPagination()
		if (this.userAuthorizationService && user) {
			const scoped = await this.userAuthorizationService.scopeCriteriaByCategories(user, criteriaAll)
			if (scoped.isEmpty) {
				return exportToExcel([], {
					title: 'Reporte de Inventario de Dispositivos',
					subject: 'Inventario de computadores'
				})
			}
			criteriaAll = scoped.criteria
		}
		return this.deviceRepository.donwload(criteriaAll)
	}
}

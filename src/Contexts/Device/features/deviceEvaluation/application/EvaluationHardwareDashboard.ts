import { MigrationRule } from '../domain/entity/MigrationRule'
import type {
	EvaluationHardwareDashboardResponse,
	EvaluationHardwareDeviceDto
} from '../domain/entity/EvaluationHardwareDashboard.dto'
import { mapDeviceToEvaluationDto } from '../domain/service/mapDeviceToEvaluationDto'
import type { MigrationRuleRepository } from '../domain/repository/MigrationRuleRepository'
import type { HardwareEvaluationRepository } from '../domain/repository/HardwareEvaluationRepository'
import { Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { Filter } from '../../../../Shared/domain/criteria/Filter';
import { Operator } from '../../../../Shared/domain/criteria/FilterOperator';
import { Filters } from '../../../../Shared/domain/criteria/Filters';

export class EvaluationHardwareDashboard {
	private readonly migrationRuleRepository: MigrationRuleRepository
	private readonly hardwareEvaluationRepository: HardwareEvaluationRepository

	constructor({
		migrationRuleRepository,
		hardwareEvaluationRepository
	}: {
		migrationRuleRepository: MigrationRuleRepository
		hardwareEvaluationRepository: HardwareEvaluationRepository
	}) {
		this.migrationRuleRepository = migrationRuleRepository
		this.hardwareEvaluationRepository = hardwareEvaluationRepository
	}

	async run(criteria: Criteria): Promise<EvaluationHardwareDashboardResponse> {
		// 1. Obtener la regla activa
		const activeRuleDto = await this.migrationRuleRepository.findActiveRule()
		if (!activeRuleDto) {
			return {
				message: 'No active migration rule found.',
				summary: { total: 0, apto: 0, noApto: 0, isDiskOk: 0, isProcessorOk: 0, isRamOk: 0 },
				devices: [],
				info: { total: 0, page: 1, totalPage: 1 }
			}
		}

		const ruleEntity = MigrationRule.fromPrimitives(activeRuleDto)

		// 2. Obtener los conteos de aptos/no aptos para el resumen del dashboard
		const osIds = ruleEntity.approvedOperatingSystemValue
		let effectiveCriteria = criteria
		
		if (osIds.length > 0 && !criteria.searchValueInArray('operatingSystemId')) {
			const osFilters = osIds.map(id => 
				Filter.fromValues({
					field: 'operatingSystemId',
					operator: osIds.length > 1 ? Operator.OR : Operator.EQUAL,
					value: id
				})
			)

			effectiveCriteria = new Criteria(
				new Filters([...criteria.filters.value, ...osFilters]),
				criteria.order,
				criteria.pageSize,
				criteria.pageNumber
			)
		}

		const criteriaForSummary = effectiveCriteria.withoutPagination()
		console.log(criteriaForSummary.filters)
		const { data: allPendingDevices, total: totalSummary } =
			await this.hardwareEvaluationRepository.findPendingDevices(ruleEntity, criteriaForSummary)

		// 3. Con el listado de todos los devices hacer el conteo
		let apto = 0
		let isRamOk = 0
		let isDiskOk = 0
		let isProcessorOk = 0
		let noApto = 0

		allPendingDevices.forEach(device => {
			const result = ruleEntity.evaluateDeviceCompatibility(device)
			if (result.isRamOk) isRamOk++
			if (result.isDiskOk) isDiskOk++
			if (result.isProcessorOk) isProcessorOk++			

			if (result.isApto) {
				apto++
			} else {
				noApto++
			}
		})

		// 3. Obtener los dispositivos paginados y filtrados (incluyendo filtros de aptitud si existen)
		// El repositorio debe aplicar la lógica de compatibilidad de la regla y los filtros de aptitud
		const { data: paginatedDevices, total: totalPaginatedDevices } =
			await this.hardwareEvaluationRepository.findPendingDevices(ruleEntity, criteria)

		// 4. Mapear los dispositivos obtenidos a DTOs de evaluación
		const allEvaluations: EvaluationHardwareDeviceDto[] = paginatedDevices.map(device =>
			mapDeviceToEvaluationDto(device, ruleEntity)
		)

		return {
			migrationRule: activeRuleDto,
			summary: {
				total: totalSummary, // Total de todos los dispositivos evaluables
				apto,
				noApto,
				isDiskOk,
				isProcessorOk,
				isRamOk
			},
			devices: allEvaluations,
			info: {
				total: totalPaginatedDevices, // Total de dispositivos en la lista paginada (después de filtros de aptitud)
				page:
					criteria?.pageNumber === undefined || criteria?.pageNumber === null || criteria?.pageNumber === 0
						? 1
						: criteria?.pageNumber,
				totalPage: this.calcularPaginas(totalPaginatedDevices, criteria?.pageSize)
			}
		}
	}

	calcularPaginas(totalElementos: number, pageSize?: number | null): number {
		// si el pageSize es null o 0, devuelve 1 pagina ya que esta devolviendo todos los elementos de la lista
		if (!pageSize || pageSize === 0) return 1
		// Calcula el número de páginas redondeando hacia arriba
		return Math.ceil(totalElementos / pageSize)
	}
}

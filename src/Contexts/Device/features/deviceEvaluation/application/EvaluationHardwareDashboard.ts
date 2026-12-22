import { MigrationRule } from '../domain/entity/MigrationRule'
import type {
	EvaluationHardwareDashboardResponse,
	EvaluationHardwareDeviceDto
} from '../domain/entity/EvaluationHardwareDashboard.dto'
import { mapDeviceToEvaluationDto } from '../domain/service/mapDeviceToEvaluationDto'
import type { MigrationRuleRepository } from '../domain/repository/MigrationRuleRepository'
import type { HardwareEvaluationRepository } from '../domain/repository/HardwareEvaluationRepository'
import type { Criteria } from '../../../../Shared/domain/criteria/Criteria'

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

		// 2. Ejecutar en paralelo el conteo agregado en SQL y la lista paginada
		const [summaryCounts, paginatedResult] = await Promise.all([
			this.hardwareEvaluationRepository.countDevicesByCompatibility(ruleEntity, criteria),
			this.hardwareEvaluationRepository.findPendingDevices(ruleEntity, criteria)
		])

		const { total: totalSummary, apto, noApto, isDiskOk, isProcessorOk, isRamOk } = summaryCounts
		const { data: paginatedDevices, total: totalPaginatedDevices } = paginatedResult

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

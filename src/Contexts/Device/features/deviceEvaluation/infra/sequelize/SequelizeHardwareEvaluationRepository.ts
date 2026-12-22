import { type FindOptions } from 'sequelize'
import { DeviceModel } from '../../../../Device/infrastructure/sequelize/schema/DeviceSchema'
import { MigrationRule } from '../../domain/entity/MigrationRule'
import { SequelizeCriteriaConverter } from '../../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { HardwareEvaluationAssociation } from './HardwareEvaluationAssociation'
import { GenericCacheInvalidator } from '../../../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import { Criteria } from '../../../../../Shared/domain/criteria/Criteria'
import { Filter } from '../../../../../Shared/domain/criteria/Filter'
import { Filters } from '../../../../../Shared/domain/criteria/Filters'
import { Operator } from '../../../../../Shared/domain/criteria/FilterOperator'
import { Order } from '../../../../../Shared/domain/criteria/Order'
import type { HardwareEvaluationRepository } from '../../domain/repository/HardwareEvaluationRepository'
import type { DeviceComputerDto } from '../../../../Device/domain/dto/Computer.dto'
import type { ResponseDB } from '../../../../../Shared/domain/ResponseType'
import type { CacheInvalidator } from '../../../../../Shared/domain/repository/CacheInvalidator'
import type { CacheService } from '../../../../../Shared/domain/CacheService'
import type { DeviceId } from '../../../../Device/domain/valueObject/DeviceId'
import type { Primitives } from '../../../../../Shared/domain/value-object/Primitives'
import { TimeTolive } from '../../../../../Shared/domain/CacheRepository'
import { EvaluationExcelService } from '../../domain/entity/EvaluationExcelService.dto'
import { exportToExcel } from '../../../../../Shared/infrastructure/utils/ExcelExporter'
import { MigrationRuleId } from '../../domain/valueObject/MigrationRuleId'
//import { sequelize } from '../../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'

/**
 * @description Implementación en Sequelize para la evaluación masiva de hardware.
 */
export class SequelizeHardwareEvaluationRepository
	extends SequelizeCriteriaConverter
	implements HardwareEvaluationRepository, CacheInvalidator
{
	private readonly cacheKeyPrefix = 'hardwareEvaluation'
	private readonly cache: CacheService
	private readonly cacheInvalidator: GenericCacheInvalidator

	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKeyPrefix)
	}

	async countDevicesByCompatibility(
		rule: MigrationRule,
		criteria?: Criteria
	): Promise<{
		apto: number
		noApto: number
		total: number
		isRamOk: number
		isDiskOk: number
		isProcessorOk: number
	}> {
		const summaryBaseCriteria = criteria
			? criteria
					.withoutFilter('isApto', 'isNoApto', 'isRamApto', 'isDiskApto', 'isProcessorApto')
					.withoutPagination()
			: new Criteria(Filters.none(), Order.none())

		const buildCountOptions = (extraFilterField?: string): FindOptions => {
			const effectiveCriteria = extraFilterField
				? new Criteria(
						new Filters([
							...summaryBaseCriteria.filters.value,
							Filter.fromValues({ field: extraFilterField, operator: Operator.EQUAL, value: 'true' })
						]),
						summaryBaseCriteria.order
					)
				: summaryBaseCriteria

			const baseOptions = this.convert(effectiveCriteria)
			return HardwareEvaluationAssociation.convertFilter({
				criteria: effectiveCriteria,
				options: baseOptions,
				rule
			})
		}

		// Ejecutar todos los conteos en paralelo y cachear por criteria sin paginación
		return this.cache.getCachedData({
			cacheKey: `${this.cacheKeyPrefix}:count`,
			criteria: summaryBaseCriteria,
			ttl: TimeTolive.VERY_LONG,
			fetchFunction: async () => {
				const [apto, total, isRamOk, isDiskOk, isProcessorOk] = await Promise.all([
					DeviceModel.count(buildCountOptions('isApto')),
					DeviceModel.count(buildCountOptions()),
					DeviceModel.count(buildCountOptions('isRamApto')),
					DeviceModel.count(buildCountOptions('isDiskApto')),
					DeviceModel.count(buildCountOptions('isProcessorApto'))
				])

				return {
					apto,
					noApto: Math.max(0, total - apto),
					total,
					isRamOk,
					isDiskOk,
					isProcessorOk
				}
			}
		})
	}
	/**
	 * @method findPendingDevices
	 * @description Busca dispositivos tipo computadora que no tengan Windows 10 instalado.
	 */
	async findPendingDevices(rule: MigrationRule, criteria?: Criteria): Promise<ResponseDB<DeviceComputerDto>> {
		const options = criteria ? this.convert(criteria) : {}
		const optionsWithAssociation = HardwareEvaluationAssociation.convertFilter({ criteria, options, rule })

		return this.cache.getCachedData<ResponseDB<DeviceComputerDto>>({
			cacheKey: `${this.cacheKeyPrefix}:pending`,
			criteria,
			ttl: TimeTolive.VERY_LONG,
			fetchFunction: async () => {
				const { count: total, rows: devices } = await DeviceModel.findAndCountAll(optionsWithAssociation)

				// Mapeo para aplanar la estructura de Sequelize al DTO esperado por la capa de aplicación
				const data = devices.map(device => {
					const plainDevice = device.get({ plain: true }) as DeviceComputerDto
					const { computer, ...deviceBase } = plainDevice

					return {
						...deviceBase,
						...computer,
						id: deviceBase.id // Aseguramos que el ID sea el del dispositivo
					} as DeviceComputerDto
				})

				return {
					data,
					total
				}
			}
		})
	}

	async donwload(evaluations: EvaluationExcelService[], activeRuleId: Primitives<MigrationRuleId>): Promise<Buffer> {
		return await exportToExcel(evaluations, {
			title: 'Reporte de Evaluación de Hardware para Migración',
			subject: `Regla ID: ${activeRuleId}`
		})
	}

	/**
	 * @method invalidateMigrationRuleCache
	 * @description Invalidates all model series-related cache entries.
	 * Implements MigrationRuleCacheInvalidator interface.
	 */
	async invalidate(params?: Primitives<DeviceId> | Record<string, string>): Promise<void> {
		await this.cacheInvalidator.invalidate(params)
	}
}

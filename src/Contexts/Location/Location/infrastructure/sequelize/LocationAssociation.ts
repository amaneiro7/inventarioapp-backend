import { Op, type FindOptions, type IncludeOptions, type Order, type WhereOptions } from 'sequelize'
import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { applyInetIlikeFilter } from '../../../../Shared/infrastructure/persistance/Sequelize/applyInetIlikeFilter'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { ISPLinkId } from '../../../ISPLinks/domain/valueObject/ISPLinkId'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'

/**
 * A utility class for handling associations in Location queries.
 */
export class LocationAssociation {
	/**
	 * Converts filter criteria into Sequelize FindOptions.
	 *
	 * @param {Criteria} criteria - The criteria to convert.
	 * @param {FindOptions} options - The initial find options.
	 * @returns {FindOptions} The updated find options with associations.
	 */
	static convertFilter(criteria: Criteria, options: FindOptions): FindOptions {
		const whereFilters = { ...options.where } // Clone to avoid direct mutation

		// ------------------- 1. INCLUDES DEFINITION -------------------
		// Define all 1:1 (belongsTo) associations included in the main query.
		// N:M `ispLinks` are intentionally hydrated per page in SequelizeLocationRepository
		// so `subQuery: false` keeps LIMIT/OFFSET/COUNT exact and nested ORDER BY aliases in FROM.
		const administrativeRegionInclude: IncludeOptions = {
			association: 'administrativeRegion',
			required: true
		}
		const regionInclude: IncludeOptions = {
			association: 'region',
			required: true,
			include: [administrativeRegionInclude]
		}
		const stateInclude: IncludeOptions = { association: 'state', required: true, include: [regionInclude] }
		const cityInclude: IncludeOptions = { association: 'city', required: true, include: [stateInclude] }
		const siteInclude: IncludeOptions = { association: 'site', required: true, include: [cityInclude] }
		const typeOfSiteInclude: IncludeOptions = { association: 'typeOfSite' }
		const locationStatusInclude: IncludeOptions = { association: 'locationStatus' }

		// ------------------- 2. CONFIGURACIÓN DE FILTROS -------------------
		// Para cada posible filtro, verificamos si está presente en los whereFilters.
		// Si lo está, configuramos el include correspondiente y eliminamos el filtro del where principal.
		// Esto asegura que los filtros se apliquen correctamente a través de las asociaciones.

		options.include = [siteInclude, typeOfSiteInclude, locationStatusInclude]
		options.subQuery = false

		this.applyIspLinkFilter(whereFilters)

		// Configuración de filtros para asociaciones anidadas (ejemplo: city -> state -> region -> administrativeRegion)
		if ('administrativeRegionId' in whereFilters) {
			administrativeRegionInclude.where = {
				id: whereFilters.administrativeRegionId
			}

			delete whereFilters.administrativeRegionId
		}
		if ('regionId' in whereFilters) {
			regionInclude.where = {
				id: whereFilters.regionId
			}

			delete whereFilters.regionId
		}
		if ('stateId' in whereFilters) {
			stateInclude.where = {
				id: whereFilters.stateId
			}

			delete whereFilters.stateId
		}
		if ('cityId' in whereFilters) {
			cityInclude.where = {
				id: whereFilters.cityId
			}

			delete whereFilters.cityId
		}

		// Poder filtrar por subred (DataTypes.INET requiere CAST a TEXT para usar ILIKE parametrizado)
		applyInetIlikeFilter({
			sourceWhere: whereFilters,
			targetWhere: whereFilters as WhereOptions,
			filterKey: 'subnet',
			column: 'Location.subnet'
		})

		options.where = whereFilters
		options.order = this.transformOrder(options.order)

		return options
	}

	private static applyIspLinkFilter(whereFilters: Record<string | symbol, unknown>): void {
		if (!('ispLinkId' in whereFilters)) return

		const rawFilter = whereFilters.ispLinkId
		delete whereFilters.ispLinkId

		const existingAnd = Array.isArray(whereFilters[Op.and]) ? (whereFilters[Op.and] as WhereOptions[]) : []
		const predicates: WhereOptions[] = []

		const appendExists = (negated: boolean, sqlCondition: string): void => {
			const prefix = negated ? 'NOT EXISTS' : 'EXISTS'
			predicates.push(
				sequelize.literal(
					`${prefix} (SELECT 1 FROM "location_isp_link" AS "lil" WHERE "lil"."location_id" = "Location"."id" AND ${sqlCondition})`
				) as unknown as WhereOptions
			)
		}

		const escapeValidUuid = (value: unknown): string => {
			const validId = new ISPLinkId(String(value)).value
			return sequelize.escape(validId)
		}

		if (typeof rawFilter === 'string') {
			appendExists(false, `"lil"."isp_link_id" = ${escapeValidUuid(rawFilter)}`)
		} else if (typeof rawFilter === 'object' && rawFilter !== null && !Array.isArray(rawFilter)) {
			const filterObj = rawFilter as Record<symbol, unknown>
			const operators = Object.getOwnPropertySymbols(filterObj)

			if (operators.length === 0) {
				throw new InvalidArgumentError('Filtro ispLinkId inválido: no contiene operadores válidos.')
			}

			for (const op of operators) {
				const value = filterObj[op]

				if (op === Op.eq) {
					appendExists(false, `"lil"."isp_link_id" = ${escapeValidUuid(value)}`)
				} else if (op === Op.ne) {
					appendExists(true, `"lil"."isp_link_id" = ${escapeValidUuid(value)}`)
				} else if (op === Op.in) {
					const list = Array.isArray(value) ? value : []
					if (list.length === 0) {
						predicates.push(sequelize.literal('1 = 0') as unknown as WhereOptions)
					} else {
						const escapedList = list.map(escapeValidUuid).join(', ')
						appendExists(false, `"lil"."isp_link_id" IN (${escapedList})`)
					}
				} else if (op === Op.notIn) {
					const list = Array.isArray(value) ? value : []
					if (list.length > 0) {
						const escapedList = list.map(escapeValidUuid).join(', ')
						appendExists(true, `"lil"."isp_link_id" IN (${escapedList})`)
					}
				} else if (op === Op.iLike) {
					const rawStr = String(value ?? '')
					const pattern = rawStr.includes('%') ? rawStr : `%${rawStr}%`
					appendExists(false, `CAST("lil"."isp_link_id" AS TEXT) ILIKE ${sequelize.escape(pattern)}`)
				} else {
					throw new InvalidArgumentError(`Operador no soportado para el filtro ispLinkId: ${String(op)}`)
				}
			}
		} else {
			throw new InvalidArgumentError('Filtro ispLinkId inválido.')
		}

		if (predicates.length > 0) {
			whereFilters[Op.and] = [...existingAnd, ...predicates]
		}
	}

	private static transformOrder(order: Order | undefined): Order | undefined {
		if (!order || !Array.isArray(order) || order.length === 0) return undefined

		const orderMap: Record<string, string[]> = {
			name: ['name'],
			typeOfSiteId: ['typeOfSite', 'name'],
			locationStatusId: ['locationStatus', 'name'],
			subnet: ['subnet'],
			updatedAt: ['updatedAt'],
			createdAt: ['createdAt'],
			siteId: ['site', 'name'],
			cityId: ['site', 'city', 'name'],
			stateId: ['site', 'city', 'state', 'name'],
			regionId: ['site', 'city', 'state', 'region', 'name'],
			administrativeRegionId: ['site', 'city', 'state', 'region', 'administrativeRegion', 'name']
		}

		const transformedOrder = (order as Array<[string, string]>).map(([field, direction]) => {
			const mappedPath = orderMap[field]
			if (!mappedPath) {
				throw new InvalidArgumentError(`Campo de ordenamiento no permitido para ubicaciones: '${field}'.`)
			}
			return [...mappedPath, direction]
		})

		return transformedOrder as Order
	}
}

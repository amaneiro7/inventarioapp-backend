import { applyInetIlikeFilter } from '../../../../Shared/infrastructure/persistance/Sequelize/applyInetIlikeFilter'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type FindOptions, type IncludeOptions, type Order, type WhereOptions } from 'sequelize'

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
		// Define all possible associations that can be included in the query.
		// These are later referenced by the filter configuration.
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
		const ispLinkInclude: IncludeOptions = {
			association: 'ispLinks',
			attributes: ['id', 'name'],
			through: { attributes: [] } // Exclude attributes from the join table
		}

		// ------------------- 2. CONFIGURACIÓN DE FILTROS -------------------
		// Para cada posible filtro, verificamos si está presente en los whereFilters.
		// Si lo está, configuramos el include correspondiente y eliminamos el filtro del where principal.
		// Esto asegura que los filtros se apliquen correctamente a través de las asociaciones.

		options.include = [siteInclude, typeOfSiteInclude, locationStatusInclude, ispLinkInclude]

		if ('ispLinkId' in whereFilters) {
			ispLinkInclude.where = { id: whereFilters.ispLinkId }
			delete whereFilters.ispLinkId
		}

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

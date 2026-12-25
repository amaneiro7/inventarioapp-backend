import { Op, QueryTypes } from 'sequelize'
import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { UnidadModel } from './UnidadSchema'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { SequelizeCriteriaConverter } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { GenericCacheInvalidator } from '../../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { OptimisticConcurrencyError } from '../../../../Shared/domain/errors/OptimisticConcurrencyError'
import type { CacheService } from '../../../../Shared/domain/CacheService'
import type { Nullable } from '../../../../Shared/domain/Nullable'
import type { Primitives } from '../../../../Shared/domain/value-object/Primitives'
import type { ResponseDB } from '../../../../Shared/domain/ResponseType'
import type { UnidadDto, UnidadPrimitives } from '../../domain/entity/Unidad.dto'
import type { Criteria } from '../../../../Shared/domain/criteria/Criteria'
import type { UnidadChainResult, UnidadRepository } from '../../domain/repository/UnidadRepository'
import type { UnidadId } from '../../domain/valueObject/UnidadId'
import type { CodigoInterno } from '../../domain/valueObject/CodigoInterno'
import type { CentroDeCosto } from '../../domain/valueObject/CentroDeCosto'
import type { UnidadName } from '../../domain/valueObject/UnidadName'
import type { CacheInvalidator } from '../../../../Shared/domain/repository/CacheInvalidator'

/**
 * @description Concrete implementation of the UnidadRepository using Sequelize.
 */
export class SequelizeUnidadRepository
	extends SequelizeCriteriaConverter
	implements UnidadRepository, CacheInvalidator
{
	private readonly cacheKeyPrefix = 'unidad'
	private readonly cache: CacheService
	private readonly cacheInvalidator: GenericCacheInvalidator

	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKeyPrefix)
	}

	/**
	 * @method searchAll
	 * @description Recupera una lista paginada de unidades basada en criterios,
	 * enriqueciendo cada registro con su jerarquía ascendente completa (full_chain).
	 */
	async searchAll(criteria: Criteria): Promise<ResponseDB<UnidadDto>> {
		const options = this.convert(criteria)

		const cacheKey = `${this.cacheKeyPrefix}:lists:${criteria.hash()}`

		return this.cache.getCachedData<ResponseDB<UnidadDto>>({
			cacheKey,
			criteria,
			ttl: TimeTolive.VERY_LONG,
			fetchFunction: async () => {
				const { rows, count } = await UnidadModel.findAndCountAll(options)
				const plainUnidades = rows.map(row => row.get({ plain: true })) as UnidadDto[]

				// Recuperamos las jerarquías de forma masiva para optimizar el rendimiento
				const unidadIds = plainUnidades.map(u => u.id)
				const fullChainMap = await this.getUnidadesFullChains(unidadIds)

				const dataWithFullChain = plainUnidades.map(unidad => {
					const chainResult = fullChainMap.get(unidad.id)
					unidad.full_chain = chainResult
						? { text: chainResult.pathString, levels: chainResult.pathArray }
						: null
					return unidad
				})

				return { data: dataWithFullChain, total: count } as ResponseDB<UnidadDto>
			}
		})
	}

	async findById(id: Primitives<UnidadId>): Promise<Nullable<UnidadDto>> {
		const cacheKey = `${this.cacheKeyPrefix}:id:${id}`

		return this.cache.getCachedData<Nullable<UnidadDto>>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const unidad = await UnidadModel.findByPk(id, {
					attributes: [
						'id',
						'name',
						'level',
						'centroDeCosto',
						'codigoInterno',
						'isUnitActive',
						'parentId',
						'version',
						'updatedAt'
					],
					include: [
						{
							association: 'cargos',
							attributes: ['id', 'name'],
							through: { attributes: [] }
						},
						{
							association: 'parent',
							attributes: ['id', 'name']
						}
					]
				})
				if (!unidad) return null

				const plainUnidad = unidad.get({ plain: true }) as UnidadDto

				// Obtenemos la cadena jerárquica completa (text y levels) de forma recursiva
				const fullChainMap = await this.getUnidadesFullChains([String(id)])
				const chainResult = fullChainMap.get(String(id))

				plainUnidad.full_chain = chainResult
					? { text: chainResult.pathString, levels: chainResult.pathArray }
					: null

				return plainUnidad
			}
		})
	}
	async findByCodigoInterno(code: Primitives<CodigoInterno>): Promise<Nullable<UnidadDto>> {
		const cacheKey = `${this.cacheKeyPrefix}:codigoInterno:${code}`

		return this.cache.getCachedData<Nullable<UnidadDto>>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const unidad = await UnidadModel.findOne({
					where: { codigoInterno: code },
					include: [
						{
							association: 'cargos',
							attributes: ['id', 'name'],
							through: { attributes: [] }
						}
					]
				})
				return unidad ? (unidad.get({ plain: true }) as UnidadDto) : null
			}
		})
	}
	async findByCentroDeCosto(costCenter: Primitives<CentroDeCosto>): Promise<Nullable<UnidadDto>> {
		const cacheKey = `${this.cacheKeyPrefix}:centroDeCosto:${costCenter}`

		return this.cache.getCachedData<Nullable<UnidadDto>>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const unidad = await UnidadModel.findOne({
					where: { centroDeCosto: costCenter },
					include: [
						{
							association: 'cargos',
							attributes: ['id', 'name'],
							through: { attributes: [] }
						}
					]
				})
				return unidad ? (unidad.get({ plain: true }) as UnidadDto) : null
			}
		})
	}

	/**
	 * @method findByIds
	 * @description Retrieves multiple Unidads by their unique identifiers in a single query.
	 * This method is optimized for bulk lookups and does not use caching.
	 * This method is optimized for bulk lookups and includes caching.
	 * @param {string[]} ids An array of cargo IDs to find.
	 * @returns {Promise<UnidadDto[]>} A promise resolving to an array of found cargo DTOs.
	 */
	async findByParentId(parentId: Primitives<UnidadId>): Promise<UnidadDto[]> {
		const children = await UnidadModel.findAll({
			where: { parentId }
		})
		return children.map(child => child.get({ plain: true })) as UnidadDto[]
	}

	async findByIds(ids: string[]): Promise<UnidadDto[]> {
		const sortedIds = [...new Set(ids)].sort() // Deduplicate and sort for a consistent cache key
		const cacheKey = `${this.cacheKeyPrefix}:ids:${sortedIds.join(',')}`

		return this.cache.getCachedData<UnidadDto[]>({
			cacheKey,
			ttl: TimeTolive.VERY_LONG,
			fetchFunction: async () => {
				const unidads = await UnidadModel.findAll({
					where: { id: { [Op.in]: sortedIds } }
				})
				return unidads.map(unidad => unidad.get({ plain: true })) as UnidadDto[]
			}
		})
	}

	async findByName(name: Primitives<UnidadName>): Promise<Nullable<UnidadDto>> {
		const cacheKey = `${this.cacheKeyPrefix}:name:${name}`

		return this.cache.getCachedData<Nullable<UnidadDto>>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const unidad = await UnidadModel.findOne({ where: { name } })
				return unidad ? (unidad.get({ plain: true }) as UnidadDto) : null
			}
		})
	}

	async save(payload: UnidadPrimitives): Promise<void> {
		const transaction = await sequelize.transaction()
		try {
			const { cargos, version: payloadVersion, ...restPayload } = payload
			const existing = await UnidadModel.findByPk(payload.id, {
				attributes: ['id', 'version'],
				transaction
			})

			let unidadInstance: UnidadModel | null = null
			if (!existing) {
				unidadInstance = await UnidadModel.create({ ...restPayload, version: 0 }, { transaction })
			} else {
				const expectedVersion = payloadVersion ?? existing.version ?? 0
				const [affectedRows] = await UnidadModel.update(
					{ ...restPayload, version: expectedVersion + 1 },
					{ where: { id: payload.id, version: expectedVersion }, transaction }
				)
				if (affectedRows === 0) {
					throw new OptimisticConcurrencyError()
				}
				unidadInstance = await UnidadModel.findByPk(payload.id, { transaction })
			}

			if (unidadInstance && cargos) {
				await unidadInstance.setCargos(cargos, { transaction })
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			if (error instanceof OptimisticConcurrencyError) {
				throw error
			}
			throw new InvalidArgumentError(
				`Error saving Unidad: ${error instanceof Error ? error.message : String(error)}`
			)
		}
	}

	async remove(id: Primitives<UnidadId>): Promise<void> {
		await UnidadModel.destroy({ where: { id } })
	}

	/**
	 * @method invalidateUnidadCache
	 * @description Invalidates all model series-related cache entries.
	 * Implements UnidadCacheInvalidator interface.
	 */
	async invalidate(params?: Primitives<UnidadId> | Record<string, string>): Promise<void> {
		await Promise.all([
			this.cacheInvalidator.invalidate(params),
			this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:tree` })
		])
	}

	/**
	 * @method getTree
	 * @description Genera un árbol jerárquico de todas las unidades con un código incremental (ej: 1.2.4).
	 */
	async getTree(): Promise<Array<UnidadDto & { codigo_hie: string }>> {
		const query = `
			WITH RECURSIVE unidad_hierarchy AS (
				-- Caso base: Unidades raíz (sin padre)
				SELECT
					id,
					name,
					parent_id,
					level,
					centro_de_costo,
					codigo_interno,
					is_unit_active,
					CAST(ROW_NUMBER() OVER (ORDER BY name) AS TEXT) AS codigo_hie,
					ARRAY[ROW_NUMBER() OVER (ORDER BY name)] AS sort_path,
					1 AS depth
				FROM unidades
				WHERE parent_id IS NULL AND deleted_at IS NULL

				UNION ALL

				-- Paso recursivo: Unir hijos con padres (protegido contra ciclos)
				SELECT
					u.id,
					u.name,
					u.parent_id,
					u.level,
					u.centro_de_costo,
					u.codigo_interno,
					u.is_unit_active,
					uh.codigo_hie || '.' || CAST(ROW_NUMBER() OVER (PARTITION BY u.parent_id ORDER BY u.name) AS TEXT),
					uh.sort_path || ROW_NUMBER() OVER (PARTITION BY u.parent_id ORDER BY u.name),
					uh.depth + 1
				FROM unidades u
				INNER JOIN unidad_hierarchy uh ON u.parent_id = uh.id
				WHERE u.deleted_at IS NULL AND uh.depth < 20
			)
			SELECT
				id,
				name,
				parent_id AS "parentId",
				level,
				centro_de_costo AS "centroDeCosto",
				codigo_interno AS "codigoInterno",
				is_unit_active AS "isUnitActive",
				codigo_hie
			FROM unidad_hierarchy
			ORDER BY sort_path;
		`

		const cacheKey = `${this.cacheKeyPrefix}:tree`

		return this.cache.getCachedData<Array<UnidadDto & { codigo_hie: string }>>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const results = await sequelize.query(query, {
					type: QueryTypes.SELECT,
					raw: true
				})
				return results as Array<UnidadDto & { codigo_hie: string }>
			}
		})
	}

	/**
	 * @method getUnidadesFullChains
	 * @description Obtiene la jerarquía ascendente completa para un lote de unidades de forma eficiente.
	 */
	async getUnidadesFullChains(unidadIds: string[]): Promise<Map<string, UnidadChainResult>> {
		if (unidadIds.length === 0) return new Map()

		interface UnidadHierarchyRow {
			original_unidad_id: string
			full_chain_path: string
		}

		const recursiveQuery = `
            WITH RECURSIVE UnidadHierarchy AS (
                SELECT
                    u.id AS original_unidad_id,                                        
                    u.parent_id,
                    u.name::TEXT AS full_chain_path,
                    1 AS depth
                FROM unidades AS u
                WHERE u.id IN (:unidadIds)

                UNION ALL

                SELECT
                    uh.original_unidad_id,                                        
                    u.parent_id,
                    u.name::TEXT || ' > ' || uh.full_chain_path::TEXT,
                    uh.depth + 1
                FROM unidades AS u
                INNER JOIN UnidadHierarchy AS uh ON u.id = uh.parent_id
                WHERE uh.depth < 20
            )
            SELECT DISTINCT ON (original_unidad_id)
                original_unidad_id,
                full_chain_path
            FROM UnidadHierarchy
            ORDER BY original_unidad_id, depth DESC;
        `

		const results = await UnidadModel.sequelize!.query<UnidadHierarchyRow>(recursiveQuery, {
			replacements: { unidadIds },
			type: QueryTypes.SELECT
		})

		const fullChainMap = new Map<string, UnidadChainResult>()
		for (const row of results) {
			const pathString = row.full_chain_path

			// Convertimos la cadena de ruta en un array para facilitar su uso posterior (1.2.4)
			const pathArray = pathString.split(' > ')
			fullChainMap.set(row.original_unidad_id, {
				pathString,
				pathArray
			})
		}
		return fullChainMap
	}
}

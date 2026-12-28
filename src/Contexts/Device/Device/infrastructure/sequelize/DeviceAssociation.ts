import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { MainCategoryList } from '../../../../Category/MainCategory/domain/MainCategoryDefaultData'
import { UnidadId } from '../../../../employee/Unidad/domain/valueObject/UnidadId'
import { type IncludeOptions, type Order, type FindOptions, type WhereOptions, Op } from 'sequelize'
import type { Criteria } from '../../../../Shared/domain/criteria/Criteria'

/**
 * @class DeviceAssociation
 * @description A utility class to build complex Sequelize query options for the Device model.
 * It dynamically constructs nested includes and applies filters and order clauses based on a Criteria object.
 */
export class DeviceAssociation {
	/**
	 * @method convertFilterLocation
	 * @description Converts a Criteria object into a Sequelize FindOptions object by mapping filters and orderings
	 * to their respective nested associations.
	 * @param {Criteria} criteria The criteria object containing filters, order, and pagination.
	 * @param {FindOptions} options The base Sequelize options to be modified.
	 * @returns {FindOptions} The fully constructed Sequelize FindOptions object.
	 */
	convertFilterLocation(criteria: Criteria, options: FindOptions): FindOptions {
		const mainCategoryFilter = criteria.obtainFilterValue('mainCategoryId')
		const mainCategoryId = (
			Array.isArray(mainCategoryFilter)
				? mainCategoryFilter
				: mainCategoryFilter !== undefined && mainCategoryFilter !== null
					? [mainCategoryFilter]
					: []
		) as string[]
		const whereFilters = { ...options.where } // Clone to avoid direct mutation

		// ------------------- 1. INCLUDES DEFINITION -------------------
		// Define all possible associations that can be included in the query.
		// These are later referenced by the filter configuration.
		const modelComputerInclude: IncludeOptions = {
			association: 'modelComputer',
			include: ['memoryRamType'],
			attributes: [
				'memoryRamTypeId',
				'memoryRamSlotQuantity',
				'hasBluetooth',
				'hasWifiAdapter',
				'hasDVI',
				'hasHDMI',
				'hasVGA'
			]
		}

		const modelLaptopInclude: IncludeOptions = {
			association: 'modelLaptop',
			include: ['memoryRamType'],
			attributes: [
				'memoryRamTypeId',
				'memoryRamSlotQuantity',
				'hasBluetooth',
				'hasWifiAdapter',
				'hasDVI',
				'hasHDMI',
				'hasVGA',
				'batteryModel'
			]
		}

		const modelMonitorInclude: IncludeOptions = {
			association: 'modelMonitor', // 0 - 2
			attributes: ['screenSize', 'hasDVI', 'hasHDMI', 'hasVGA']
		}
		const modelPrinterInclude: IncludeOptions = {
			association: 'modelPrinter', // 0 - 3
			attributes: ['cartridgeModel']
		}
		const modelKeyboardInclude: IncludeOptions = {
			association: 'modelKeyboard', // 0 - 4
			include: ['inputType'],
			attributes: ['inputTypeId', 'hasFingerPrintReader']
		}
		const modelMouseInclude: IncludeOptions = {
			association: 'modelMouse', // 0 - 5
			include: ['inputType'],
			attributes: ['inputTypeId']
		}

		const modelInclude: IncludeOptions = {
			association: 'model',
			include: [
				modelComputerInclude,
				modelLaptopInclude,
				modelMonitorInclude,
				modelPrinterInclude,
				modelKeyboardInclude,
				modelMouseInclude
			],
			attributes: ['name', 'categoryId', 'brandId', 'generic']
		}

		const mainCategoryInclude: IncludeOptions = {
			association: 'mainCategory',
			attributes: ['id', 'name']
		}
		const categoryInclude: IncludeOptions = {
			association: 'category',
			include: [mainCategoryInclude]
		}

		const brandInclude: IncludeOptions = {
			association: 'brand',
			attributes: ['id', 'name']
		}
		const statusInclude: IncludeOptions = {
			association: 'status',
			attributes: ['id', 'name']
		}

		const cargoInclude: IncludeOptions = {
			association: 'cargo', // 4 - 0
			attributes: ['id', 'name']
		}

		const unidadInclude: IncludeOptions = {
			association: 'unidad' // 4 - 4
		}

		const employeInclude: IncludeOptions = {
			association: 'employee', // 4
			attributes: [
				'id',
				'userName',
				'type',
				'name',
				'lastName',
				'email',
				'isStillWorking',
				'unidadId',
				'employeeCode',
				'nationality',
				'cedula',
				'extension',
				'phone'
			],
			include: [cargoInclude, unidadInclude]
		}

		const processorInclude: IncludeOptions = {
			association: 'processor',
			attributes: ['productCollection', 'numberModel', 'name', 'frequency', 'cores', 'threads']
		}
		const hardDriveCapacityInclude: IncludeOptions = {
			association: 'hardDriveCapacity',
			attributes: ['name']
		}
		const hardDriveTypeInclude: IncludeOptions = {
			association: 'hardDriveType',
			attributes: ['name']
		}
		const operatingSystemFamilyInclude: IncludeOptions = {
			association: 'family',
			attributes: ['name']
		}
		const operatingSystemInclude: IncludeOptions = {
			association: 'operatingSystem',
			attributes: ['name', 'buildNumber', 'version', 'operatingSystemFamilyId'],
			include: [operatingSystemFamilyInclude]
		}
		const operatingSystemArqInclude: IncludeOptions = {
			association: 'operatingSystemArq',
			attributes: ['name']
		}

		const computerInclude: IncludeOptions = {
			association: 'computer', // 5
			required: mainCategoryId.includes(MainCategoryList.COMPUTER),
			include: [
				processorInclude,
				hardDriveCapacityInclude,
				hardDriveTypeInclude,
				operatingSystemInclude,
				operatingSystemArqInclude
			],
			attributes: [
				'computerName',
				'processorId',
				'memoryRam',
				'memoryRamCapacity',
				'hardDriveCapacityId',
				'hardDriveTypeId',
				'operatingSystemId',
				'operatingSystemArqId',
				'macAddress',
				'ipAddress'
			]
		}

		const mfpInclude: IncludeOptions = {
			association: 'printer',
			required: mainCategoryId.includes(MainCategoryList.PRINTERS)
		}
		const hardDriveInclude: IncludeOptions = {
			association: 'hardDrive',
			include: ['hardDriveCapacity', 'hardDriveType']
		}

		const administrativeRegionInclude: IncludeOptions = {
			association: 'administrativeRegion',
			required: true,
			attributes: ['name']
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
		const locationInclude: IncludeOptions = {
			association: 'location',
			include: [typeOfSiteInclude, siteInclude]
		}

		const historyInclude: IncludeOptions = {
			association: 'history',
			include: [
				{
					association: 'user',
					attributes: [],
					include: [
						{
							association: 'employee',
							attributes: ['name', 'lastName', 'userName', 'email']
						}
					]
				},
				'employee'
			],
			separate: true,
			order: [['createdAt', 'DESC']]
		}

		const parentDeviceInclude: IncludeOptions = {
			association: 'parentDevice',
			attributes: ['id', 'serial', 'activo', 'categoryId', 'statusId'],
			include: [
				{ association: 'category', attributes: ['id', 'name'] },
				{ association: 'status', attributes: ['id', 'name'] }
			]
		}

		const peripheralsInclude: IncludeOptions = {
			association: 'peripherals',
			attributes: ['id', 'serial', 'activo', 'categoryId', 'statusId', 'parentDeviceId'],
			include: [
				{ association: 'category', attributes: ['id', 'name'] },
				{ association: 'status', attributes: ['id', 'name'] }
			],
			separate: true
		}

		options.include = [
			modelInclude,
			categoryInclude,
			brandInclude,
			statusInclude,
			employeInclude,
			computerInclude,
			hardDriveInclude,
			locationInclude,
			mfpInclude,
			historyInclude,
			peripheralsInclude,
			parentDeviceInclude
		]

		// ------------------- 2. DYNAMIC FILTER APPLICATION -------------------
		// This section handles special-case filters that require complex logic.

		// Poder filtrar por main category
		if ('mainCategoryId' in whereFilters) {
			categoryInclude.required = true
			mainCategoryInclude.where = {
				id: whereFilters.mainCategoryId
			}
			delete whereFilters.mainCategoryId
		}
		// Poder filtrar por las caracteristicas de computer
		if ('computerName' in whereFilters) {
			computerInclude.where = {
				...(computerInclude.where || {}),
				computerName: whereFilters.computerName
			}
			delete whereFilters.computerName
		}
		if ('processorId' in whereFilters) {
			computerInclude.where = {
				...(computerInclude.where || {}),
				processorId: whereFilters.processorId
			}
			delete whereFilters.processorId
		}
		if ('hardDriveCapacityId' in whereFilters) {
			computerInclude.where = {
				...(computerInclude.where || {}),
				hardDriveCapacityId: whereFilters.hardDriveCapacityId
			}
			delete whereFilters.hardDriveCapacityId
		}
		if ('hardDriveTypeId' in whereFilters) {
			computerInclude.where = {
				...(computerInclude.where || {}),
				hardDriveTypeId: whereFilters.hardDriveTypeId
			}
			delete whereFilters.hardDriveTypeId
		}
		if ('operatingSystemId' in whereFilters) {
			computerInclude.where = {
				...(computerInclude.where || {}),
				operatingSystemId: whereFilters.operatingSystemId
			}
			delete whereFilters.operatingSystemId
		}
		if ('operatingSystem' in whereFilters) {
			operatingSystemInclude.where = {
				...(operatingSystemInclude.where || {}),
				name: whereFilters.operatingSystem
			}
			delete whereFilters.operatingSystem
		}
		if ('operatingSystemArqId' in whereFilters) {
			computerInclude.where = {
				...(computerInclude.where || {}),
				operatingSystemArqId: whereFilters.operatingSystemArqId
			}
			delete whereFilters.operatingSystemArqId
		}
		if ('memoryRam' in whereFilters) {
			computerInclude.where = {
				...(computerInclude.where || {}),
				memoryRam: whereFilters.memoryRam
			}
			delete whereFilters.memoryRam
		}
		if ('memoryRamCapacity' in whereFilters) {
			computerInclude.where = {
				...(computerInclude.where || {}),
				memoryRamCapacity: whereFilters.memoryRamCapacity
			}
			delete whereFilters.memoryRamCapacity
		}
		if ('hardDriveCapacity' in whereFilters) {
			hardDriveCapacityInclude.where = {
				...(hardDriveCapacityInclude.where || {}),
				name: whereFilters.hardDriveCapacity
			}
			delete whereFilters.hardDriveCapacity
		}
		if ('macAddress' in whereFilters) {
			computerInclude.where = {
				...(computerInclude.where || {}),
				macAddress: whereFilters.macAddress
			}
			delete whereFilters.macAddress
		}
		// Poder filtrar por direccion IP (DataTypes.INET requiere CAST a TEXT para usar ILIKE parametrizado)
		if ('ipAddress' in whereFilters) {
			const subnetFilter = whereFilters.ipAddress as { [key: symbol]: string }
			const rawIpValue = String(subnetFilter[Object.getOwnPropertySymbols(subnetFilter)[0]] ?? '')
			const ipPattern = rawIpValue.includes('%') ? rawIpValue : `%${rawIpValue}%`
			const existingAnd: WhereOptions[] = Array.isArray(
				(computerInclude.where as Record<symbol, unknown> | undefined)?.[Op.and]
			)
				? ((computerInclude.where as Record<symbol, WhereOptions[]>)[Op.and] ?? [])
				: []

			computerInclude.where = {
				...computerInclude.where,
				[Op.and]: [
					...existingAnd,
					sequelize.where(sequelize.cast(sequelize.col('computer.ip_address'), 'TEXT'), {
						[Op.iLike]: ipPattern
					})
				]
			}
			// El filtro usa solo claves Symbol (Op.and); sin required=true Sequelize hace LEFT JOIN y no filtra filas sin computer
			computerInclude.required = true

			delete whereFilters.ipAddress
		}
		/**
		 * @SpecialFilter memoryRamTypeId
		 * @description This filter is unique because the 'memoryRamTypeId' field can exist in either
		 * the 'modelComputer' or 'modelLaptop' association. A standard WHERE clause on one would exclude the other.
		 * @solution To solve this, we apply an [Op.or] condition on the parent 'modelInclude'.
		 * We use Sequelize's '$association.column syntax to reference columns in nested includes,
		 * allowing us to build a condition that checks both possible paths.
		 */
		// Poder filtrar por tipo de memoria ram en computadoras o laptops
		if ('memoryRamTypeId' in whereFilters) {
			const ramTypeFilter = whereFilters.memoryRamTypeId
			const typedWhereFilters = whereFilters as Record<symbol, WhereOptions[]>
			const existingAnd: WhereOptions[] = Array.isArray(typedWhereFilters[Op.and])
				? typedWhereFilters[Op.and]
				: []

			typedWhereFilters[Op.and] = [
				...existingAnd,
				{
					[Op.or]: [
						{ '$model.modelComputer.memory_ram_type_id$': ramTypeFilter },
						{ '$model.modelLaptop.memory_ram_type_id$': ramTypeFilter }
					]
				}
			]

			// 3. The parent model is required for the filter to apply correctly.
			modelInclude.required = true

			// 4. Clean up the processed filter.
			delete whereFilters.memoryRamTypeId
		}
		// Poder filtrar por nombre de procesador
		if ('processor' in whereFilters) {
			processorInclude.where = {
				name: whereFilters.processor
			}
			delete whereFilters.processor
		}

		//Filtrar por Cargo
		if ('cargoId' in whereFilters) {
			employeInclude.required = true
			cargoInclude.where = {
				id: whereFilters.cargoId
			}
			delete whereFilters?.cargoId
		}
		//Filtrar por unidad
		if ('unidadId' in whereFilters) {
			employeInclude.required = true

			const unidadIdFilter = whereFilters.unidadId as { [key: symbol]: string }
			const rawUnidadId = String(unidadIdFilter[Object.getOwnPropertySymbols(unidadIdFilter)[0]] ?? '')
			const validUnidadId = new UnidadId(rawUnidadId).value
			const escapedUnidadId = sequelize.escape(validUnidadId)

			// Implementación de búsqueda jerárquica recursiva con UUID validado y escapado
			unidadInclude.where = {
				id: {
					[Op.in]: sequelize.literal(`(
						WITH RECURSIVE subordinates AS (
							SELECT id FROM unidades WHERE id = ${escapedUnidadId}
							UNION
							SELECT u.id FROM unidades u
							INNER JOIN subordinates s ON s.id = u.parent_id
						)
						SELECT id FROM subordinates
					)`)
				}
			}
			delete whereFilters?.unidadId
		}

		// Poder filtrar por ubicacion - Tipo de sitio
		if ('typeOfSiteId' in whereFilters) {
			locationInclude.required = true
			typeOfSiteInclude.where = {
				id: whereFilters.typeOfSiteId
			}
			delete whereFilters.typeOfSiteId
		}
		// Poder filtrar por ubicacion - por sitio
		if ('siteId' in whereFilters) {
			locationInclude.required = true
			siteInclude.where = {
				id: whereFilters.siteId
			}
			delete whereFilters?.siteId
		}

		// Poder filtrar por ciudad
		if ('cityId' in whereFilters) {
			locationInclude.required = true
			cityInclude.where = {
				id: whereFilters.cityId
			}

			delete whereFilters?.cityId
		}

		// Poder filtrar por estado
		if ('stateId' in whereFilters) {
			locationInclude.required = true
			stateInclude.where = {
				id: whereFilters.stateId
			}

			delete whereFilters?.stateId
		}

		// Poder filtrar por region
		if ('regionId' in whereFilters) {
			locationInclude.required = true
			regionInclude.where = {
				id: whereFilters.regionId
			}

			delete whereFilters?.regionId
		}
		// Poder filtrar por region administrativa
		if ('administrativeRegionId' in whereFilters) {
			locationInclude.required = true
			administrativeRegionInclude.where = {
				id: whereFilters.administrativeRegionId
			}

			delete whereFilters?.administrativeRegionId
		}

		// Re-assign the modified where clauses back to the options.
		options.where = whereFilters

		// --- 3. Order Transformation ---
		// The `transformOrder` method correctly maps frontend field names (e.g., 'cityId')
		// to the nested Sequelize structure required for sorting on associated tables.
		options.order = this.transformOrder(options.order)

		return options
	}

	/**
	 * @private
	 * @method transformOrder
	 * @description Transforms a simple order format into a nested format for Sequelize.
	 * @param {Order | undefined} order The order configuration from the criteria.
	 * @returns {Order | undefined} A Sequelize-compatible nested order configuration.
	 */
	private transformOrder(order: Order | undefined): Order | undefined {
		if (!order || !Array.isArray(order) || order.length === 0) return undefined

		const orderMap: Record<string, string[]> = {
			employeeId: ['employee', 'userName'],
			cargoId: ['employee', 'cargo', 'name'],
			unidadId: ['employee', 'unidad', 'name'],
			locationId: ['location', 'name'],
			cityId: ['location', 'site', 'city', 'name'],
			stateId: ['location', 'site', 'city', 'state', 'name'],
			regionId: ['location', 'site', 'city', 'state', 'region', 'name'],
			administrativeRegionId: ['location', 'site', 'city', 'state', 'region', 'administrativeRegion', 'name'],
			ipAddress: ['computer', 'ipAddress'],
			categoryId: ['category', 'name'],
			computerName: ['computer', 'computerName'],
			memoryRamCapacity: ['computer', 'memoryRamCapacity'],
			processorId: ['computer', 'processor', 'name'],
			operatingSystemId: ['computer', 'operatingSystem', 'name'],
			operatingSystemArqId: ['computer', 'operatingSystemArq', 'name'],
			hardDriveCapacityId: ['computer', 'hardDriveCapacity', 'name'],
			hardDriveTypeId: ['computer', 'hardDriveType', 'name'],
			brandId: ['brand', 'name'],
			modelId: ['model', 'name']
		}
		const transformedOrder = (order as Array<[string, string]>).map(([field, direction]) => {
			const mappedPath = orderMap[field]
			// If a mapping exists, use the nested path. Otherwise, use the original field name.
			return mappedPath ? [...mappedPath, direction] : [field, direction]
		})

		return transformedOrder as Order
	}
}

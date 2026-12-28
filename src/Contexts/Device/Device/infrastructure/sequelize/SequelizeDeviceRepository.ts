import { Op } from 'sequelize'
import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { SequelizeCriteriaConverter } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { DeviceModel } from './schema/DeviceSchema'
import { DeviceAssociation } from './DeviceAssociation'
import { DeviceComputer } from '../../domain/entity/Computer'
import { DeviceHardDrive } from '../../domain/entity/HardDrive'
import { DevicePrinter } from '../../domain/entity/Printer'
import { GenericCacheInvalidator } from '../../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { OptimisticConcurrencyError } from '../../../../Shared/domain/errors/OptimisticConcurrencyError'
import { exportToExcel } from '../../../../Shared/infrastructure/utils/ExcelExporter'
import { clearComputerDataset } from './clearComputerDataset'
import type { Transaction, Model, ModelStatic } from 'sequelize'
import type { DeviceRepository } from '../../domain/repository/DeviceRepository'
import type { Criteria } from '../../../../Shared/domain/criteria/Criteria'
import type { CacheService } from '../../../../Shared/domain/CacheService'
import type { DevicePrimitives, DeviceDto } from '../../domain/dto/Device.dto'
import type { ResponseDB } from '../../../../Shared/domain/ResponseType'
import type { CacheInvalidator } from '../../../../Shared/domain/repository/CacheInvalidator'
import type { Primitives } from '../../../../Shared/domain/value-object/Primitives'
import type { DeviceId } from '../../domain/valueObject/DeviceId'
import type { DeviceActivo } from '../../domain/valueObject/DeviceActivo'
import type { DeviceSerial } from '../../domain/valueObject/DeviceSerial'
import type { BrandId } from '../../../../Brand/domain/valueObject/BrandId'
import type { CategoryId } from '../../../../Category/Category/domain/valueObject/CategoryId'
import type { UnidadRepository } from '../../../../employee/Unidad/domain/repository/UnidadRepository'

/**
 * @class SequelizeDeviceRepository
 * @extends SequelizeCriteriaConverter
 * @implements {DeviceRepository}
 * @description Concrete implementation of the DeviceRepository using Sequelize.
 */
export class SequelizeDeviceRepository
	extends SequelizeCriteriaConverter
	implements DeviceRepository, CacheInvalidator
{
	private readonly models = sequelize.models
	private readonly cacheKeyPrefix = 'devices'
	private readonly cache: CacheService
	private readonly unidadRepository: UnidadRepository
	private readonly cacheInvalidator: GenericCacheInvalidator

	constructor({ cache, unidadRepository }: { cache: CacheService; unidadRepository: UnidadRepository }) {
		super()
		this.cache = cache
		this.unidadRepository = unidadRepository
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKeyPrefix)
	}

	async searchAll(criteria: Criteria): Promise<ResponseDB<DeviceDto>> {
		const options = this.convert(criteria)
		const cacheKey = `${this.cacheKeyPrefix}:lists:${criteria.hash()}`
		return this.cache.getCachedData<ResponseDB<DeviceDto>>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const { count, rows } = await DeviceModel.findAndCountAll(options)
				const plainDevices = rows.map(row => row.get({ plain: true })) as DeviceDto[]

				// Enriquecer con jerarquía de unidad del empleado
				const unidadIds = [...new Set(plainDevices.map(d => d.employee?.unidadId).filter(Boolean))] as string[]
				const fullChainMap = await this.unidadRepository.getUnidadesFullChains(unidadIds)

				plainDevices.forEach(device => {
					if (device.employee?.unidadId && device.employee.unidad) {
						device.employee.unidad.full_chain = {
							text: fullChainMap.get(device.employee.unidadId)?.pathString ?? null,
							levels: fullChainMap.get(device.employee.unidadId)?.pathArray ?? []
						}
					}
				})

				return { total: count, data: plainDevices } as ResponseDB<DeviceDto>
			}
		})
	}

	async matching(criteria: Criteria): Promise<ResponseDB<DeviceDto>> {
		const options = this.convert(criteria)
		const deviceOptions = new DeviceAssociation().convertFilterLocation(criteria, options)
		const cacheKey = `${this.cacheKeyPrefix}:matching:${criteria.hash()}`
		return this.cache.getCachedData<ResponseDB<DeviceDto>>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const { count, rows } = await DeviceModel.findAndCountAll(deviceOptions)
				const plainDevices = rows.map(row => row.get({ plain: true })) as DeviceDto[]

				// Enriquecer con jerarquía de unidad del empleado
				const unidadIds = [...new Set(plainDevices.map(d => d.employee?.unidadId).filter(Boolean))] as string[]
				const fullChainMap = await this.unidadRepository.getUnidadesFullChains(unidadIds)
				plainDevices.forEach(device => {
					if (device.employee?.unidadId && device.employee.unidad) {
						device.employee.unidad.full_chain = {
							text: fullChainMap.get(device.employee.unidadId)?.pathString ?? null,
							levels: fullChainMap.get(device.employee.unidadId)?.pathArray ?? []
						}
					}
				})

				return { total: count, data: plainDevices } as ResponseDB<DeviceDto>
			}
		})
	}

	async findByParentDeviceId(parentDeviceId: Primitives<DeviceId>): Promise<DeviceDto[]> {
		const rows = await DeviceModel.findAll({
			where: { parentDeviceId },
			include: ['computer', 'hardDrive', 'printer']
		})
		return rows.map(row => row.get({ plain: true })) as DeviceDto[]
	}

	async findById(id: string): Promise<DeviceDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:id:${id}`
		return this.cache.getCachedData<DeviceDto | null>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const device = await DeviceModel.findByPk(id, {
					include: [
						{
							association: 'model',
							attributes: ['id', 'name', 'generic'],
							include: [
								{ association: 'modelComputer', include: ['memoryRamType'] },
								{ association: 'modelLaptop', include: ['memoryRamType'] }
							]
						},
						'category',
						{ association: 'brand', attributes: ['id', 'name'] },
						'status',
						{
							association: 'peripherals',
							attributes: ['id', 'serial', 'activo', 'categoryId', 'statusId', 'parentDeviceId'],
							include: [
								{ association: 'category', attributes: ['id', 'name'] },
								{ association: 'status', attributes: ['id', 'name'] }
							],
							separate: true
						},
						{
							association: 'parentDevice',
							attributes: ['id', 'serial', 'activo', 'categoryId', 'statusId'],
							include: [
								{ association: 'category', attributes: ['id', 'name'] },
								{ association: 'status', attributes: ['id', 'name'] }
							]
						},
						{ association: 'employee', attributes: ['id', 'userName', 'name', 'lastName', 'email'] },
						{
							association: 'computer',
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
							],
							include: [
								{
									association: 'processor',
									attributes: [
										'productCollection',
										'numberModel',
										'name',
										'frequency',
										'cores',
										'threads'
									]
								},
								{
									association: 'hardDriveCapacity',
									attributes: ['name']
								},
								{
									association: 'hardDriveType',
									attributes: ['name']
								},
								{
									association: 'operatingSystem',
									attributes: ['name', 'buildNumber', 'version', 'operatingSystemFamilyId'],
									include: ['family']
								},
								{
									association: 'operatingSystemArq',
									attributes: ['name']
								}
							]
						},
						{
							association: 'hardDrive',
							attributes: ['hardDriveCapacityId', 'hardDriveTypeId'],
							include: [
								{
									association: 'hardDriveCapacity',
									attributes: ['name']
								},
								{
									association: 'hardDriveType',
									attributes: ['name']
								}
							]
						},
						{ association: 'printer', attributes: ['ipAddress'] },
						{
							association: 'location',
							attributes: ['name', 'typeOfSiteId'],
							include: [
								{ association: 'typeOfSite', attributes: ['name'] },
								{
									association: 'site',
									attributes: ['name', 'address'],
									include: [
										{
											association: 'city',
											attributes: ['name'],
											include: [
												{
													association: 'state',
													attributes: ['name'],
													include: [
														{
															association: 'region',
															attributes: ['name'],
															include: [
																{
																	association: 'administrativeRegion',
																	attributes: ['name']
																}
															]
														}
													]
												}
											]
										}
									]
								}
							]
						},
						{
							association: 'history',
							include: [
								{
									association: 'user',
									attributes: ['employeeId'],
									include: [
										{
											association: 'employee',
											attributes: ['name', 'lastName', 'userName', 'email']
										}
									]
								},
								{
									association: 'employee',
									attributes: ['name', 'lastName', 'userName', 'email']
								}
							],
							order: [['createdAt', 'DESC']]
						}
					]
				})
				return device ? (device.get({ plain: true }) as DeviceDto) : null
			}
		})
	}

	/**
	 * @method findByIds
	 * @description Retrieves multiple devices by their unique identifiers in a single query.
	 * This method is optimized for bulk lookups and does not use caching.
	 * This method is optimized for bulk lookups and includes caching.
	 * @param {string[]} ids An array of Device IDs to find.
	 * @returns {Promise<DeviceDto[]>} A promise resolving to an array of found Device DTOs.
	 */
	async findByIds(ids: string[]): Promise<DeviceDto[]> {
		if (ids.length === 0) return []
		const sortedIds = [...new Set(ids)].sort() // Deduplicate and sort for a consistent cache key
		const cacheKey = `${this.cacheKeyPrefix}:ids:${sortedIds.join(',')}`

		return this.cache.getCachedData<DeviceDto[]>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const devices = await DeviceModel.findAll({
					where: { id: { [Op.in]: sortedIds } },
					include: ['computer', 'hardDrive', 'printer']
				})
				return devices.map(device => device.get({ plain: true })) as DeviceDto[]
			}
		})
	}

	async searchByActivo(activo: Primitives<DeviceActivo>): Promise<DeviceDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:activo:${activo}`
		return this.cache.getCachedData<DeviceDto | null>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const device = await DeviceModel.findOne({ where: { activo } })
				return device ? (device.get({ plain: true }) as DeviceDto) : null
			}
		})
	}

	async searchBySerial(serial: Primitives<DeviceSerial>): Promise<DeviceDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:serial:${serial}`
		return this.cache.getCachedData<DeviceDto | null>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const device = await DeviceModel.findOne({ where: { serial } })
				return device ? (device.get({ plain: true }) as DeviceDto) : null
			}
		})
	}
	async searchBySerialAndBrand(
		serial: Primitives<DeviceSerial>,
		brandId: Primitives<BrandId>,
		categoryId: Primitives<CategoryId>
	): Promise<DeviceDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:serial:${serial}:brand:${brandId}:category:${categoryId}`
		return this.cache.getCachedData<DeviceDto | null>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const device = await DeviceModel.findOne({ where: { serial, brandId, categoryId } })
				return device ? (device.get({ plain: true }) as DeviceDto) : null
			}
		})
	}

	async searchByComputerName(computerName: string): Promise<DeviceDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:computerName:${computerName}`
		return this.cache.getCachedData<DeviceDto | null>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const data = await DeviceModel.findOne({
					include: [{ association: 'computer', attributes: [], where: { computerName } }]
				})
				return data ? (data.get({ plain: true }) as DeviceDto) : null
			}
		})
	}

	async runInTransaction<T>(work: (transaction: Transaction) => Promise<T>): Promise<T> {
		return sequelize.transaction(work)
	}

	async countDependencies(
		deviceId: Primitives<DeviceId>
	): Promise<{ peripherals: number; softwareAssignments: number; todos: number }> {
		const models = DeviceModel.sequelize?.models ?? this.models
		const [peripherals, softwareAssignments, todos] = await Promise.all([
			DeviceModel.count({ where: { parentDeviceId: deviceId } }),
			models?.SoftwareAssignment ? models.SoftwareAssignment.count({ where: { deviceId } }) : Promise.resolve(0),
			models?.Todo ? models.Todo.count({ where: { deviceId } }) : Promise.resolve(0)
		])
		return { peripherals, softwareAssignments, todos }
	}

	async save(payload: DevicePrimitives, externalTransaction?: Transaction): Promise<void> {
		const isExternalTransaction = Boolean(externalTransaction)
		const transaction = externalTransaction ?? (await sequelize.transaction())
		try {
			const deviceData = {
				id: payload.id,
				serial: payload.serial,
				activo: payload.activo,
				statusId: payload.statusId,
				parentDeviceId: payload.parentDeviceId ?? null,
				categoryId: payload.categoryId,
				brandId: payload.brandId,
				modelId: payload.modelId,
				employeeId: payload.employeeId ?? null,
				locationId: payload.locationId ?? null,
				observation: payload.observation,
				stockNumber: payload.stockNumber
			}

			const existing = await DeviceModel.findByPk(payload.id, {
				attributes: ['id', 'version', 'categoryId'],
				transaction
			})

			if (!existing) {
				await DeviceModel.create({ ...deviceData, version: 0 }, { transaction })
			} else {
				const expectedVersion = payload.version ?? existing.version ?? 0
				const [affectedRows] = await DeviceModel.update(
					{ ...deviceData, version: expectedVersion + 1 },
					{ where: { id: payload.id, version: expectedVersion }, transaction }
				)
				if (affectedRows === 0) {
					throw new OptimisticConcurrencyError()
				}
			}

			const wasComputer = existing
				? DeviceComputer.isComputerCategory({ categoryId: existing.categoryId })
				: false
			const wasHardDrive = existing
				? DeviceHardDrive.isHardDriveCategory({ categoryId: existing.categoryId })
				: false
			const wasPrinter = existing ? DevicePrinter.isPrinterCategory({ categoryId: existing.categoryId }) : false

			const isComputer = DeviceComputer.isComputerCategory({ categoryId: payload.categoryId })
			const isHardDrive = DeviceHardDrive.isHardDriveCategory({ categoryId: payload.categoryId })
			const isPrinter = DevicePrinter.isPrinterCategory({ categoryId: payload.categoryId })

			if (existing && existing.categoryId !== payload.categoryId) {
				if (wasComputer && !isComputer) {
					await this.models.DeviceComputer.destroy({ where: { deviceId: payload.id }, transaction })
				}
				if (wasHardDrive && !isHardDrive) {
					await this.models.DeviceHardDrive.destroy({ where: { deviceId: payload.id }, transaction })
				}
				if (wasPrinter && !isPrinter) {
					await this.models.DevicePrinter.destroy({ where: { deviceId: payload.id }, transaction })
				}
			}

			if (isComputer) {
				await this.upsertAssociatedDeviceModel(this.models.DeviceComputer, payload, transaction)
			}
			if (isHardDrive) {
				await this.upsertAssociatedDeviceModel(this.models.DeviceHardDrive, payload, transaction)
			}
			if (isPrinter) {
				await this.upsertAssociatedDeviceModel(this.models.DevicePrinter, payload, transaction)
			}

			if (!isExternalTransaction) {
				await transaction.commit()
			}
		} catch (error) {
			if (!isExternalTransaction) {
				await transaction.rollback()
			}
			if (error instanceof OptimisticConcurrencyError) {
				throw error
			}
			throw new InvalidArgumentError(
				`Error saving device: ${error instanceof Error ? error.message : String(error)}`
			)
		}
	}

	private async upsertAssociatedDeviceModel(
		// eslint-disable-next-line @typescript-eslint/no-explicit-any
		model: ModelStatic<Model<any, any>>,
		payload: DevicePrimitives,
		transaction: Transaction
	): Promise<void> {
		await model.upsert({ deviceId: payload.id, ...payload }, { transaction })
	}

	async remove(deviceId: string): Promise<void> {
		await DeviceModel.destroy({ where: { id: deviceId } })
	}

	async donwload(criteria: Criteria): Promise<Buffer> {
		const { data } = await this.matching(criteria)
		const wbData = clearComputerDataset({ devices: data })

		return exportToExcel(wbData, {
			title: 'Reporte de Inventario de Dispositivos',
			subject: 'Inventario de computadores'
		})
	}

	/**
	 * @method invalidateDeviceCache
	 * @description Invalidates all devices-related cache entries.
	 * Implements DeviceCacheInvalidator interface.
	 */
	async invalidate(
		params?: Primitives<DeviceId> | Record<string, string | number | null | undefined>
	): Promise<void> {
		await this.cacheInvalidator.invalidate(params)

		if (params && typeof params !== 'string') {
			// Invalida cache específica por computerName
			if (params.computerName) {
				await this.cache.removeCachedData({
					cacheKey: `${this.cacheKeyPrefix}:computerName:${params.computerName}`
				})
			}
			// Invalida cache del nombre anterior si cambió (para evitar datos obsoletos)
			if (params.oldComputerName) {
				await this.cache.removeCachedData({
					cacheKey: `${this.cacheKeyPrefix}:computerName:${params.oldComputerName}`
				})
			}
			// Invalida cache por serial (actual y anterior)
			if (params.serial) {
				await this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:serial:${params.serial}` })
			}
			if (params.oldSerial) {
				await this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:serial:${params.oldSerial}` })
			}
			// Invalida cache por activo (actual y anterior)
			if (params.activo) {
				await this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:activo:${params.activo}` })
			}
			if (params.oldActivo) {
				await this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:activo:${params.oldActivo}` })
			}
			// Invalida cache compuesta (Serial + Brand + Category) actual y anterior
			if (params.serial && params.brandId && params.categoryId) {
				await this.cache.removeCachedData({
					cacheKey: `${this.cacheKeyPrefix}:serial:${params.serial}:brand:${params.brandId}:category:${params.categoryId}`
				})
			}
			if (params.oldSerial || params.oldBrandId || params.oldCategoryId) {
				const prevSerial = params.oldSerial ?? params.serial
				const prevBrandId = params.oldBrandId ?? params.brandId
				const prevCategoryId = params.oldCategoryId ?? params.categoryId
				if (prevSerial && prevBrandId && prevCategoryId) {
					await this.cache.removeCachedData({
						cacheKey: `${this.cacheKeyPrefix}:serial:${prevSerial}:brand:${prevBrandId}:category:${prevCategoryId}`
					})
				}
			}
			// Invalida todas las búsquedas por múltiples IDs (findByIds) para evitar inconsistencias en listas parciales
			await this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:ids:*` })
			// Invalida la caché de la computadora padre (actual y anterior) para refrescar su lista de periféricos
			if (params.parentDeviceId) {
				await this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:id:${params.parentDeviceId}` })
			}
			if (params.oldParentDeviceId) {
				await this.cache.removeCachedData({ cacheKey: `${this.cacheKeyPrefix}:id:${params.oldParentDeviceId}` })
			}
		}
	}
}

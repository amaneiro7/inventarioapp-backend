import { cast, col, literal, Op, where as sequelizeWhere, type Transaction, type WhereOptions } from 'sequelize'
import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { SequelizeCriteriaConverter } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { GenericCacheInvalidator } from '../../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { DeviceModel } from '../../../../Device/Device/infrastructure/sequelize/schema/DeviceSchema'
import { SoftwareModel } from '../../../Software/infrastructure/sequelize/SoftwareSchema'
import { SoftwareTypeEnum } from '../../../Software/domain/entity/Software.dto'
import { SoftwareAssignmentModel } from './SoftwareAssignmentSchema'
import {
	SoftwareAssignmentStatusEnum,
	type SoftwareAssignmentDto,
	type SoftwareAssignmentPrimitives
} from '../../domain/entity/SoftwareAssignment.dto'
import {
	type PendingSoftwareDeviceItem,
	type PendingSoftwareDevicesQuery,
	type PendingSoftwareDevicesResult,
	type PendingSoftwareTargetOption,
	type SoftwareAssignmentRepository
} from '../../domain/repository/SoftwareAssignmentRepository'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
import { type CacheService } from '../../../../Shared/domain/CacheService'
import { type CacheInvalidator } from '../../../../Shared/domain/repository/CacheInvalidator'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'

export class SequelizeSoftwareAssignmentRepository
	extends SequelizeCriteriaConverter
	implements SoftwareAssignmentRepository, CacheInvalidator
{
	private readonly cacheKeyPrefix = 'softwareAssignments'
	private readonly cache: CacheService
	private readonly cacheInvalidator: GenericCacheInvalidator

	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKeyPrefix)
	}

	async searchAll(criteria: Criteria): Promise<ResponseDB<SoftwareAssignmentDto>> {
		const sequelizeOptions = this.convert(criteria)
		sequelizeOptions.include = [
			{
				association: 'software',
				attributes: ['id', 'name', 'publisher', 'softwareType', 'approvalStatus']
			},
			{
				association: 'license',
				attributes: ['id', 'contractCode', 'status', 'expirationDate']
			},
			{
				association: 'device',
				attributes: ['id', 'serial', 'activo', 'categoryId', 'statusId']
			},
			{
				association: 'employee',
				attributes: ['id', 'userName', 'name', 'lastName']
			}
		]

		const cacheKey = `${this.cacheKeyPrefix}:lists:${criteria.hash()}`
		return this.cache.getCachedData<ResponseDB<SoftwareAssignmentDto>>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const { count, rows } = await SoftwareAssignmentModel.findAndCountAll(sequelizeOptions)
				return {
					total: count,
					data: rows.map(row => row.get({ plain: true })) as SoftwareAssignmentDto[]
				}
			}
		})
	}

	async findById(id: string): Promise<SoftwareAssignmentDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:id:${id}`
		return this.cache.getCachedData<SoftwareAssignmentDto | null>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const instance = await SoftwareAssignmentModel.findByPk(id, {
					include: [
						{ association: 'software', attributes: ['id', 'name', 'publisher', 'approvalStatus'] },
						{ association: 'license', attributes: ['id', 'contractCode', 'status', 'expirationDate'] },
						{ association: 'device', attributes: ['id', 'serial', 'activo', 'categoryId', 'statusId'] },
						{ association: 'employee', attributes: ['id', 'userName', 'name', 'lastName'] }
					]
				})
				return instance ? (instance.get({ plain: true }) as SoftwareAssignmentDto) : null
			}
		})
	}

	async findActiveDuplicate({
		softwareId,
		deviceId,
		employeeId,
		transaction
	}: {
		softwareId: string
		deviceId: string | null
		employeeId: string | null
		transaction?: Transaction
	}): Promise<SoftwareAssignmentDto | null> {
		const where: WhereOptions = {
			softwareId,
			status: SoftwareAssignmentStatusEnum.ACTIVE
		}
		if (deviceId) {
			where.deviceId = deviceId
		} else if (employeeId) {
			where.employeeId = employeeId
		}

		const existing = await SoftwareAssignmentModel.findOne({ where, transaction })
		return existing ? (existing.get({ plain: true }) as SoftwareAssignmentDto) : null
	}

	async hasActiveSoftwareForDevice({
		deviceId,
		softwareId,
		softwareType
	}: {
		deviceId: string
		softwareId?: string | null
		softwareType?: SoftwareTypeEnum
	}): Promise<boolean> {
		const whereClause: WhereOptions = {
			deviceId,
			status: SoftwareAssignmentStatusEnum.ACTIVE
		}
		if (softwareId) {
			whereClause.softwareId = softwareId
			const count = await SoftwareAssignmentModel.count({ where: whereClause })
			return count > 0
		}

		const count = await SoftwareAssignmentModel.count({
			where: whereClause,
			include: softwareType
				? [
						{
							association: 'software',
							attributes: [],
							required: true,
							where: {
								softwareType,
								isActive: true
							}
						}
					]
				: undefined
		})
		return count > 0
	}

	async findDevicesMissingSoftware(params: PendingSoftwareDevicesQuery): Promise<PendingSoftwareDevicesResult> {
		const { softwareId, softwareType, categoryIds, statusIds, locationId, search, page, pageSize } = params

		if (softwareId && !UUID_REGEX.test(softwareId)) {
			throw new InvalidArgumentError('softwareId debe ser un UUID válido.')
		}
		if (!Object.values(SoftwareTypeEnum).includes(softwareType)) {
			throw new InvalidArgumentError(`softwareType inválido: '${softwareType}'.`)
		}

		const targetSoftwareRows = await SoftwareModel.findAll({
			where: softwareId ? { id: softwareId, isActive: true } : { softwareType, isActive: true },
			attributes: ['id', 'name', 'publisher', 'softwareType', 'approvalStatus'],
			order: [['name', 'ASC']]
		})
		const availableTargetSoftware: PendingSoftwareTargetOption[] = targetSoftwareRows.map(row => ({
			id: row.id,
			name: row.name,
			publisher: row.publisher,
			softwareType: row.softwareType,
			approvalStatus: row.approvalStatus
		}))

		if (categoryIds.length === 0 || statusIds.length === 0) {
			return {
				data: [],
				total: 0,
				page,
				pageSize,
				totalPages: 0,
				availableTargetSoftware
			}
		}

		const escapedSoftwareFilter = softwareId
			? `NOT EXISTS (SELECT 1 FROM software_assignments sa WHERE sa.device_id = "Device"."id" AND sa.status = ${sequelize.escape(SoftwareAssignmentStatusEnum.ACTIVE)} AND sa.software_id = ${sequelize.escape(softwareId)})`
			: `NOT EXISTS (SELECT 1 FROM software_assignments sa INNER JOIN softwares s ON s.id = sa.software_id WHERE sa.device_id = "Device"."id" AND sa.status = ${sequelize.escape(SoftwareAssignmentStatusEnum.ACTIVE)} AND s.is_active = true AND s.software_type = ${sequelize.escape(softwareType)})`

		const andConditions: WhereOptions[] = [literal(escapedSoftwareFilter) as unknown as WhereOptions]

		const trimmedSearch = search?.trim()
		if (trimmedSearch) {
			const pattern = `%${trimmedSearch}%`
			andConditions.push({
				[Op.or]: [
					{ serial: { [Op.iLike]: pattern } },
					{ activo: { [Op.iLike]: pattern } },
					{ '$computer.computer_name$': { [Op.iLike]: pattern } },
					sequelizeWhere(cast(col('computer.ip_address'), 'TEXT'), { [Op.iLike]: pattern }),
					{ '$employee.user_name$': { [Op.iLike]: pattern } },
					{ '$employee.name$': { [Op.iLike]: pattern } },
					{ '$employee.last_name$': { [Op.iLike]: pattern } }
				]
			})
		}

		const deviceWhere: WhereOptions = {
			categoryId: { [Op.in]: categoryIds },
			statusId: { [Op.in]: statusIds },
			...(locationId ? { locationId } : {}),
			[Op.and]: andConditions
		}

		const { count, rows } = await DeviceModel.findAndCountAll({
			where: deviceWhere,
			include: [
				{ association: 'category', attributes: ['id', 'name'] },
				{ association: 'brand', attributes: ['id', 'name'] },
				{ association: 'model', attributes: ['id', 'name'] },
				{ association: 'status', attributes: ['id', 'name'] },
				{
					association: 'location',
					attributes: ['id', 'name', 'siteId'],
					include: [{ association: 'site', attributes: ['id', 'name'] }]
				},
				{ association: 'employee', attributes: ['id', 'userName', 'name', 'lastName', 'unidadId', 'cargoId'] },
				{ association: 'computer', attributes: ['computerName', 'ipAddress', 'operatingSystemId'] }
			],
			order: [
				['updatedAt', 'DESC'],
				['createdAt', 'DESC']
			],
			limit: pageSize,
			offset: (page - 1) * pageSize,
			distinct: true,
			subQuery: false
		})

		const data: PendingSoftwareDeviceItem[] = rows.map(row => {
			const plain = row.get({ plain: true }) as {
				id: string
				serial: string | null
				activo: string | null
				statusId: string
				status?: { name?: string | null } | null
				categoryId: string
				category?: { name?: string | null } | null
				brand?: { name?: string | null } | null
				model?: { name?: string | null } | null
				computer?: { computerName?: string | null; ipAddress?: string | null } | null
				locationId: string | null
				location?: { name?: string | null; site?: { name?: string | null } | null } | null
				employeeId: string | null
				employee?: { name?: string | null; lastName?: string | null; userName?: string | null } | null
				createdAt?: Date | null
				updatedAt?: Date | null
			}
			const fullEmployeeName = [plain.employee?.name, plain.employee?.lastName].filter(Boolean).join(' ').trim()
			return {
				id: plain.id,
				serial: plain.serial ?? null,
				activo: plain.activo ?? null,
				statusId: plain.statusId,
				statusName: plain.status?.name ?? null,
				categoryId: plain.categoryId,
				categoryName: plain.category?.name ?? null,
				brandName: plain.brand?.name ?? null,
				modelName: plain.model?.name ?? null,
				computerName: plain.computer?.computerName ?? null,
				ipAddress: plain.computer?.ipAddress ?? null,
				locationId: plain.locationId ?? null,
				locationName: plain.location?.name ?? null,
				siteName: plain.location?.site?.name ?? null,
				employeeId: plain.employeeId ?? null,
				employeeName: fullEmployeeName || null,
				employeeUserName: plain.employee?.userName ?? null,
				createdAt: plain.createdAt ?? null,
				updatedAt: plain.updatedAt ?? null
			}
		})

		return {
			data,
			total: count,
			page,
			pageSize,
			totalPages: Math.ceil(count / pageSize),
			availableTargetSoftware
		}
	}

	async save(payload: SoftwareAssignmentPrimitives, transaction?: Transaction): Promise<void> {
		await SoftwareAssignmentModel.upsert(payload, { transaction })
		await this.invalidate({ id: payload.id, key: payload.id })
	}

	async invalidate(params?: string | Record<string, string | number | null | undefined>): Promise<void> {
		await this.cacheInvalidator.invalidate(params)
	}
}

/* eslint-disable @typescript-eslint/no-explicit-any */
import { History } from '../entity/History'
import { type HistoryDto, type HistoryTargetEntity } from '../entity/History.dto'
import { historyEntityTypes, type HistoryEntityTypeValue } from '../valueObject/HistoryEntityType'
import { type StatusRepository } from '../../../Device/Status/domain/repository/StatusRepository'
import { type CategoryRepository } from '../../../Category/Category/domain/repository/CategoryRepository'
import { type BrandRepository } from '../../../Brand/domain/repository/BrandRepository'
import { type EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { type ModelSeriesRepository } from '../../../ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import { type HardDriveTypeRepository } from '../../../Features/HardDrive/HardDriveType/domain/repository/HardDriveTypeRepository'
import { type HardDriveCapacityRepository } from '../../../Features/HardDrive/HardDriveCapacity/domain/repository/HardDriveCapacityRepository'
import { type OperatingSystemRepository } from '../../../Features/OperatingSystem/OperatingSystem/domain/repository/OperatingSystemRepository'
import { type OperatingSystemArqRepository } from '../../../Features/OperatingSystem/OperatingSystemArq/domain/repository/OperatingSystemArqRepository'
import { type OperatingSystemFamilyRepository } from '../../../Features/OperatingSystem/OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'
import { type LocationRepository } from '../../../Location/Location/domain/repository/LocationRepository'
import { type SiteRepository } from '../../../Location/Site/domain/repository/SiteRepository'
import { type ProcessorRepository } from '../../../Features/Processor/domain/repository/ProcessorRepository'
import { type DeviceRepository } from '../../../Device/Device/domain/repository/DeviceRepository'
import { type CargoRepository } from '../../../employee/Cargo/domain/repository/CargoRepository'
import { type UnidadRepository } from '../../../employee/Unidad/domain/repository/UnidadRepository'
import { type RoleRepository } from '../../../User/Role/domain/repository/RoleRepository'
import { type UserRepository } from '../../../User/user/domain/Repository/UserRepository'
import { type SoftwareRepository } from '../../../Software/Software/domain/repository/SoftwareRepository'
import { type SoftwareLicenseRepository } from '../../../Software/SoftwareLicense/domain/repository/SoftwareLicenseRepository'
import { type SoftwareAssignmentRepository } from '../../../Software/SoftwareAssignment/domain/repository/SoftwareAssignmentRepository'
import { type SoftwareProfileRepository } from '../../../Software/SoftwareProfile/domain/repository/SoftwareProfileRepository'
import { type TodoRepository } from '../../../Todo/domain/repository/TodoRepository'
import { type ManualRepository } from '../../../KnowledgeBase/Manual/domain/repository/ManualRepository'
import { type KnownErrorRepository } from '../../../KnowledgeBase/KnownError/domain/repository/KnownErrorRepository'
import { type ShipmentRepository } from '../../../Shipment/Shipment/domain/repository/ShipmentRepository'
import { type AccessPolicyRepository } from '../../../AccessControl/AccessPolicy/domain/repository/AccessPolicyRepository'
import { type PermissionRepository } from '../../../AccessControl/Permission/domain/repository/PermissionRepository'
import { type PermissionGroupRepository } from '../../../AccessControl/PermissionGroup/domain/repository/PermissionGroupRepository'

type EnrichedEntityBucket =
	| 'status'
	| 'category'
	| 'brand'
	| 'model'
	| 'employee'
	| 'hardDriveType'
	| 'hardDriveCapacity'
	| 'operatingSystem'
	| 'operatingSystemArq'
	| 'operatingSystemFamily'
	| 'location'
	| 'site'
	| 'processor'
	| 'device'
	| 'cargo'
	| 'unidad'
	| 'role'
	| 'user'
	| 'software'
	| 'permission'
	| 'permissionGroup'

const FIELD_ENTITY_BUCKET_MAP: Record<string, EnrichedEntityBucket> = {
	// Device & Hardware
	statusId: 'status',
	categoryId: 'category',
	brandId: 'brand',
	modelId: 'model',
	employeeId: 'employee',
	hardDriveTypeId: 'hardDriveType',
	hardDriveCapacityId: 'hardDriveCapacity',
	operatingSystemId: 'operatingSystem',
	operatingSystemArqId: 'operatingSystemArq',
	locationId: 'location',
	processorId: 'processor',
	parentDeviceId: 'device',
	deviceId: 'device',
	peripheralIds: 'device',

	// Employee, User & AccessControl
	cargoId: 'cargo',
	cargoIds: 'cargo',
	unidadId: 'unidad',
	roleId: 'role',
	permissionGroupIds: 'permissionGroup',
	permissions: 'permission',
	allowedCategoryIds: 'category',

	// Software & KnowledgeBase
	softwareId: 'software',
	softwareIds: 'software',
	categoryIds: 'category',
	modelIds: 'model',
	operatingSystemFamilyId: 'operatingSystemFamily',
	operatingSystemFamilyIds: 'operatingSystemFamily',
	compatibleOsFamilies: 'operatingSystemFamily',

	// Shipment
	origin: 'site',
	destination: 'site',
	receivedBy: 'employee',

	// Actor references in audited events
	authorUserId: 'user',
	updatedByUserId: 'user',
	reportedByUserId: 'user',
	verifiedByUserId: 'user',
	sentBy: 'user',
	createdBy: 'user',
	assignedTo: 'user',
	claimedBy: 'user'
}

interface LookupSpec {
	bucket: EnrichedEntityBucket
	repository: any
	extractLabel?: (item: any) => string | undefined
	parseId?: (id: string) => unknown
}

export class HistoryEnricher {
	constructor(
		private readonly repositories: {
			statusRepository: StatusRepository
			employeeRepository: EmployeeRepository
			brandRepository: BrandRepository
			categoryRepository: CategoryRepository
			modelSeriesRepository: ModelSeriesRepository
			hardDriveTypeRepository: HardDriveTypeRepository
			hardDriveCapacityRepository: HardDriveCapacityRepository
			operatingSystemRepository: OperatingSystemRepository
			operatingSystemArqRepository: OperatingSystemArqRepository
			locationRepository: LocationRepository
			processorRepository: ProcessorRepository
			deviceRepository: DeviceRepository
			siteRepository?: SiteRepository
			cargoRepository?: CargoRepository
			unidadRepository?: UnidadRepository
			roleRepository?: RoleRepository
			userRepository?: UserRepository
			softwareRepository?: SoftwareRepository
			softwareLicenseRepository?: SoftwareLicenseRepository
			softwareAssignmentRepository?: SoftwareAssignmentRepository
			manualRepository?: ManualRepository
			knownErrorRepository?: KnownErrorRepository
			shipmentRepository?: ShipmentRepository
			accessPolicyRepository?: AccessPolicyRepository
			operatingSystemFamilyRepository?: OperatingSystemFamilyRepository
			permissionRepository?: PermissionRepository
			permissionGroupRepository?: PermissionGroupRepository
			softwareProfileRepository?: SoftwareProfileRepository
			todoRepository?: TodoRepository
		}
	) {}

	/**
	 * @method execute
	 * @description Enriches history records by replacing IDs (scalar and arrays) with readable names
	 * and attaching a unified `targetEntity` summary for the affected record.
	 */
	async execute(data: HistoryDto[]): Promise<HistoryDto[]> {
		if (data.length === 0) return []

		const entityIds = this.collectEntityIds(data)
		const [namesMap, targetEntityMap] = await Promise.all([
			this.fetchEntityNames(entityIds),
			this.fetchTargetEntities(data)
		])

		return this.mapHistoryData(data, namesMap, targetEntityMap)
	}

	/**
	 * @method sortAndFormat
	 * @description Sorts by date (desc) and adds a formatted date string for the frontend.
	 */
	sortAndFormat(history: any[]): any[] {
		if (!Array.isArray(history)) return []
		return [...history]
			.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
			.map(record => ({
				...record,
				formattedDate: new Date(record.createdAt).toLocaleString('es-VE', {
					day: '2-digit',
					month: '2-digit',
					year: 'numeric',
					hour: '2-digit',
					minute: '2-digit'
				})
			}))
	}

	private collectEntityIds(data: HistoryDto[]): Record<EnrichedEntityBucket, Set<string>> {
		const ids: Record<EnrichedEntityBucket, Set<string>> = {
			status: new Set<string>(),
			category: new Set<string>(),
			brand: new Set<string>(),
			model: new Set<string>(),
			employee: new Set<string>(),
			hardDriveType: new Set<string>(),
			hardDriveCapacity: new Set<string>(),
			operatingSystem: new Set<string>(),
			operatingSystemArq: new Set<string>(),
			operatingSystemFamily: new Set<string>(),
			location: new Set<string>(),
			site: new Set<string>(),
			processor: new Set<string>(),
			device: new Set<string>(),
			cargo: new Set<string>(),
			unidad: new Set<string>(),
			role: new Set<string>(),
			user: new Set<string>(),
			software: new Set<string>(),
			permission: new Set<string>(),
			permissionGroup: new Set<string>()
		}

		for (const item of data) {
			const cambios = History.compararDatos(item.newData, item.oldData)
			for (const key in cambios) {
				const bucket = FIELD_ENTITY_BUCKET_MAP[key]
				if (!bucket) continue

				const { oldValue, newValue } = cambios[key]
				this.addValueIdsToSet(ids[bucket], oldValue)
				this.addValueIdsToSet(ids[bucket], newValue)
			}
		}
		return ids
	}

	private addValueIdsToSet(target: Set<string>, value: unknown): void {
		if (value === null || value === undefined || value === '') {
			return
		}
		if (Array.isArray(value)) {
			for (const entry of value) {
				if (entry !== null && entry !== undefined && entry !== '') {
					target.add(String(entry))
				}
			}
			return
		}
		if (typeof value === 'string' || typeof value === 'number') {
			target.add(String(value))
		}
	}

	private async fetchEntityNames(
		ids: Record<EnrichedEntityBucket, Set<string>>
	): Promise<Partial<Record<EnrichedEntityBucket, Map<string, string>>>> {
		const {
			statusRepository,
			categoryRepository,
			brandRepository,
			modelSeriesRepository,
			employeeRepository,
			hardDriveTypeRepository,
			hardDriveCapacityRepository,
			operatingSystemRepository,
			operatingSystemArqRepository,
			operatingSystemFamilyRepository,
			locationRepository,
			siteRepository,
			processorRepository,
			deviceRepository,
			cargoRepository,
			unidadRepository,
			roleRepository,
			userRepository,
			softwareRepository,
			permissionRepository,
			permissionGroupRepository
		} = this.repositories

		const specs: LookupSpec[] = [
			{ bucket: 'status', repository: statusRepository },
			{ bucket: 'category', repository: categoryRepository },
			{ bucket: 'brand', repository: brandRepository },
			{ bucket: 'model', repository: modelSeriesRepository },
			{ bucket: 'employee', repository: employeeRepository, extractLabel: item => item.userName },
			{ bucket: 'hardDriveType', repository: hardDriveTypeRepository },
			{
				bucket: 'hardDriveCapacity',
				repository: hardDriveCapacityRepository,
				extractLabel: item => (item.name !== undefined ? `${item.name} Gb` : undefined)
			},
			{ bucket: 'operatingSystem', repository: operatingSystemRepository },
			{ bucket: 'operatingSystemArq', repository: operatingSystemArqRepository },
			{ bucket: 'operatingSystemFamily', repository: operatingSystemFamilyRepository },
			{ bucket: 'location', repository: locationRepository },
			{ bucket: 'site', repository: siteRepository },
			{ bucket: 'processor', repository: processorRepository },
			{ bucket: 'device', repository: deviceRepository, extractLabel: item => item.serial },
			{ bucket: 'cargo', repository: cargoRepository },
			{ bucket: 'unidad', repository: unidadRepository },
			{
				bucket: 'role',
				repository: roleRepository,
				parseId: id => (Number.isNaN(Number(id)) ? id : Number(id))
			},
			{
				bucket: 'user',
				repository: userRepository,
				extractLabel: item => item.employee?.userName ?? item.userName ?? item.employee?.email ?? item.id
			},
			{ bucket: 'software', repository: softwareRepository },
			{ bucket: 'permission', repository: permissionRepository },
			{ bucket: 'permissionGroup', repository: permissionGroupRepository }
		]

		const resolved = await Promise.all(
			specs.map(async spec => {
				const map = await this.fetchNames(spec.repository, Array.from(ids[spec.bucket]), spec)
				return [spec.bucket, map] as const
			})
		)

		return Object.fromEntries(resolved) as Partial<Record<EnrichedEntityBucket, Map<string, string>>>
	}

	private async fetchRecordsByIds(repository: any, ids: string[]): Promise<Map<string, any>> {
		if (!repository || ids.length === 0) return new Map()

		let results: any[] = []
		if (typeof repository.findByIds === 'function') {
			try {
				results = await repository.findByIds(ids)
			} catch {
				results = await Promise.all(
					ids.map(async id => {
						try {
							return await repository.findById(id)
						} catch {
							return null
						}
					})
				)
			}
		} else if (typeof repository.findById === 'function') {
			results = await Promise.all(
				ids.map(async id => {
					try {
						return await repository.findById(id)
					} catch {
						return null
					}
				})
			)
		}

		const map = new Map<string, any>()
		for (const item of results) {
			if (item && item.id !== undefined && item.id !== null) {
				map.set(String(item.id), item)
			}
		}
		return map
	}

	private async fetchNames(
		repository: any,
		ids: string[],
		options?: Pick<LookupSpec, 'extractLabel' | 'parseId'>
	): Promise<Map<string, string>> {
		if (!repository || ids.length === 0) return new Map()

		const parsedIds = options?.parseId ? ids.map(options.parseId) : ids
		let results: any[]

		// OPTIMIZATION: Use findByIds if available to avoid N+1 queries
		if (typeof repository.findByIds === 'function') {
			try {
				results = await repository.findByIds(parsedIds)
			} catch {
				results = (
					await Promise.all(
						parsedIds.map(async (id: unknown) => {
							try {
								return await repository.findById(id)
							} catch {
								return null
							}
						})
					)
				).filter(Boolean)
			}
		} else {
			results = (
				await Promise.all(
					parsedIds.map(async (id: unknown) => {
						try {
							return await repository.findById(id)
						} catch {
							return null
						}
					})
				)
			).filter(Boolean)
		}

		const extractLabel = options?.extractLabel ?? ((item: any) => item.name)
		const map = new Map<string, string>()
		for (const item of results) {
			if (item && item.id !== undefined && item.id !== null) {
				const label = extractLabel(item)
				if (label !== undefined && label !== null) {
					map.set(String(item.id), String(label))
				}
			}
		}
		return map
	}

	private async fetchTargetEntities(
		data: HistoryDto[]
	): Promise<Map<string, { label: string; sublabel?: string | null }>> {
		const idsByType = new Map<HistoryEntityTypeValue, Set<string>>()

		for (const item of data) {
			const entityType = item.entityType ?? historyEntityTypes.DEVICE
			const entityId = item.entityId ?? item.deviceId
			if (!entityId) continue

			// Evitar consulta adicional si Sequelize ya incluyó la entidad padre
			if (entityType === historyEntityTypes.DEVICE && item.device?.serial) {
				continue
			}
			if (entityType === historyEntityTypes.EMPLOYEE && item.employee?.userName) {
				continue
			}

			if (!idsByType.has(entityType)) {
				idsByType.set(entityType, new Set())
			}
			idsByType.get(entityType)!.add(String(entityId))
		}

		const repositoryByType: Partial<Record<HistoryEntityTypeValue, any>> = {
			[historyEntityTypes.DEVICE]: this.repositories.deviceRepository,
			[historyEntityTypes.EMPLOYEE]: this.repositories.employeeRepository,
			[historyEntityTypes.USER]: this.repositories.userRepository,
			[historyEntityTypes.ACCESS_POLICY]: this.repositories.accessPolicyRepository,
			[historyEntityTypes.PERMISSION_GROUP]: this.repositories.permissionGroupRepository,
			[historyEntityTypes.SOFTWARE]: this.repositories.softwareRepository,
			[historyEntityTypes.SOFTWARE_LICENSE]: this.repositories.softwareLicenseRepository,
			[historyEntityTypes.SOFTWARE_ASSIGNMENT]: this.repositories.softwareAssignmentRepository,
			[historyEntityTypes.MANUAL]: this.repositories.manualRepository,
			[historyEntityTypes.KNOWN_ERROR]: this.repositories.knownErrorRepository,
			[historyEntityTypes.SHIPMENT]: this.repositories.shipmentRepository,
			[historyEntityTypes.OPERATING_SYSTEM]: this.repositories.operatingSystemRepository,
			[historyEntityTypes.SOFTWARE_PROFILE]: this.repositories.softwareProfileRepository,
			[historyEntityTypes.TODO]: this.repositories.todoRepository
		}

		const resolved = new Map<string, { label: string; sublabel?: string | null }>()

		await Promise.all(
			Array.from(idsByType.entries()).map(async ([entityType, idSet]) => {
				const repository = repositoryByType[entityType]
				if (!repository) return

				const recordsMap = await this.fetchRecordsByIds(repository, Array.from(idSet))
				for (const [id, record] of recordsMap.entries()) {
					const summary = this.formatTargetEntity(entityType, record)
					if (summary) {
						resolved.set(`${entityType}:${id}`, summary)
					}
				}
			})
		)

		return resolved
	}

	private formatTargetEntity(
		entityType: HistoryEntityTypeValue,
		record: any
	): { label: string; sublabel?: string | null } | null {
		if (!record) return null

		switch (entityType) {
			case historyEntityTypes.DEVICE:
				return {
					label: String(record.serial ?? record.id),
					sublabel: record.activo ?? null
				}
			case historyEntityTypes.EMPLOYEE: {
				const fullName = [record.name, record.lastName].filter(Boolean).join(' ').trim()
				return {
					label: String(record.userName ?? (fullName || record.id)),
					sublabel: fullName || null
				}
			}
			case historyEntityTypes.USER:
				return {
					label: String(record.employee?.userName ?? record.userName ?? record.employee?.email ?? record.id),
					sublabel: record.role?.name ?? null
				}
			case historyEntityTypes.ACCESS_POLICY:
			case historyEntityTypes.PERMISSION_GROUP:
				return {
					label: String(record.name ?? record.id),
					sublabel: null
				}
			case historyEntityTypes.SOFTWARE:
				return {
					label: String(record.name ?? record.id),
					sublabel: record.publisher ?? null
				}
			case historyEntityTypes.SOFTWARE_LICENSE:
				return {
					label: String(record.contractCode ?? record.licenseKey ?? record.software?.name ?? record.id),
					sublabel: record.software?.name ?? null
				}
			case historyEntityTypes.SOFTWARE_ASSIGNMENT: {
				const target = record.device?.serial ?? record.employee?.userName ?? null
				const base = record.software?.name ?? String(record.id)
				return {
					label: target ? `${base} → ${target}` : String(base),
					sublabel: record.installedVersion ?? record.status ?? null
				}
			}
			case historyEntityTypes.MANUAL:
				return {
					label: String(record.title ?? record.slug ?? record.id),
					sublabel: record.documentVersion ? `v${record.documentVersion}` : null
				}
			case historyEntityTypes.KNOWN_ERROR:
				return {
					label: record.code
						? `${record.code}${record.title ? ` — ${record.title}` : ''}`
						: String(record.title ?? record.id),
					sublabel: record.severity ?? null
				}
			case historyEntityTypes.SHIPMENT:
				return {
					label: String(record.shipmentCode ?? record.id),
					sublabel: record.status ?? null
				}
			case historyEntityTypes.OPERATING_SYSTEM:
				return {
					label: String(record.name ?? record.id),
					sublabel: record.version ?? record.buildNumber ?? null
				}
			case historyEntityTypes.SOFTWARE_PROFILE:
				return {
					label: String(record.name ?? record.id),
					sublabel: record.isBaseDefault ? 'Estándar Base' : null
				}
			case historyEntityTypes.TODO:
				return {
					label: record.isEncrypted ? `Tarea privada (${record.id})` : String(record.title ?? record.id),
					sublabel: record.status ?? null
				}
			default:
				return null
		}
	}

	private resolveTargetEntity(
		item: HistoryDto,
		targetEntityMap: Map<string, { label: string; sublabel?: string | null }>
	): HistoryTargetEntity | undefined {
		const entityType = item.entityType ?? historyEntityTypes.DEVICE
		const entityId = item.entityId ?? item.deviceId
		if (!entityId) return undefined

		if (entityType === historyEntityTypes.DEVICE && item.device?.serial) {
			return {
				id: String(entityId),
				entityType,
				label: item.device.serial,
				sublabel: item.device.activo ?? null,
				exists: true
			}
		}

		if (entityType === historyEntityTypes.EMPLOYEE && item.employee?.userName) {
			const fullName = [item.employee.name, item.employee.lastName].filter(Boolean).join(' ').trim()
			return {
				id: String(entityId),
				entityType,
				label: item.employee.userName,
				sublabel: fullName || null,
				exists: true
			}
		}

		const fetched = targetEntityMap.get(`${entityType}:${entityId}`)
		if (fetched) {
			return {
				id: String(entityId),
				entityType,
				label: fetched.label,
				sublabel: fetched.sublabel ?? null,
				exists: true
			}
		}

		// Fallback para registros eliminados (DELETE) o cuando no existe repositorio inyectado
		const snapshot = { ...(item.oldData ?? {}), ...(item.newData ?? {}) } as Record<string, unknown>
		const fallbackLabel =
			snapshot.name ??
			snapshot.title ??
			snapshot.serial ??
			snapshot.shipmentCode ??
			snapshot.userName ??
			snapshot.code ??
			snapshot.slug ??
			entityId

		return {
			id: String(entityId),
			entityType,
			label: String(fallbackLabel),
			sublabel: null,
			exists: false
		}
	}

	private resolveDisplayValue(value: unknown, nameMap?: Map<string, string>): unknown {
		if (!nameMap || value === null || value === undefined) {
			return value
		}
		if (Array.isArray(value)) {
			return value.map(entry => {
				if (entry === null || entry === undefined) return entry
				return nameMap.get(String(entry)) ?? entry
			})
		}
		if (typeof value === 'string' || typeof value === 'number') {
			return nameMap.get(String(value)) ?? value
		}
		return value
	}

	private mapHistoryData(
		data: HistoryDto[],
		namesMap: Partial<Record<EnrichedEntityBucket, Map<string, string>>>,
		targetEntityMap: Map<string, { label: string; sublabel?: string | null }>
	): HistoryDto[] {
		return data.map(item => {
			const cambios = History.compararDatos(item.newData, item.oldData)
			const enrichedCambios: Record<string, { oldValue: unknown; newValue: unknown }> = {}

			for (const key in cambios) {
				const { oldValue, newValue } = cambios[key]
				const bucket = FIELD_ENTITY_BUCKET_MAP[key]
				const nameMap = bucket ? namesMap[bucket] : undefined

				enrichedCambios[key] = {
					oldValue: this.resolveDisplayValue(oldValue, nameMap),
					newValue: this.resolveDisplayValue(newValue, nameMap)
				}
			}

			if (enrichedCambios.memoryRamCapacity) {
				const oldVal = Number(enrichedCambios.memoryRamCapacity.oldValue)
				const newVal = Number(enrichedCambios.memoryRamCapacity.newValue)
				if (oldVal === newVal) {
					delete enrichedCambios.memoryRamCapacity
				}
			}

			delete enrichedCambios.id

			return {
				...item,
				targetEntity: this.resolveTargetEntity(item, targetEntityMap),
				cambios: enrichedCambios
			}
		})
	}
}

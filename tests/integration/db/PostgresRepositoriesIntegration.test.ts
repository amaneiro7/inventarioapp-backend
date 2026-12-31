import { randomUUID } from 'node:crypto'
import { config } from '../../../src/Contexts/Shared/infrastructure/config'
import { sequelize } from '../../../src/Contexts/Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { initializeModels } from '../../../src/Contexts/Shared/infrastructure/persistance/Sequelize/initializeModels'
import { CacheService } from '../../../src/Contexts/Shared/domain/CacheService'
import { type CacheRepository } from '../../../src/Contexts/Shared/domain/CacheRepository'
import { Criteria } from '../../../src/Contexts/Shared/domain/criteria/Criteria'
import { Operator } from '../../../src/Contexts/Shared/domain/criteria/FilterOperator'
import { OptimisticConcurrencyError } from '../../../src/Contexts/Shared/domain/errors/OptimisticConcurrencyError'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { CategoryValues } from '../../../src/Contexts/Category/Category/domain/CategoryOptions'
import { MainCategoryList } from '../../../src/Contexts/Category/MainCategory/domain/MainCategoryDefaultData'
import { EmployeeTypesEnum } from '../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeType'
import { UserStatusEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserStatus'
import { historyEntityTypes } from '../../../src/Contexts/History/domain/valueObject/HistoryEntityType'
import { acionTypes } from '../../../src/Contexts/History/domain/valueObject/HistoryAction'
import {
	SoftwareApprovalStatusEnum,
	SoftwareLicenseModelEnum,
	SoftwareTypeEnum
} from '../../../src/Contexts/Software/Software/domain/entity/Software.dto'
import { SoftwareLicenseStatusEnum } from '../../../src/Contexts/Software/SoftwareLicense/domain/entity/SoftwareLicense.dto'
import { SequelizeDeviceRepository } from '../../../src/Contexts/Device/Device/infrastructure/sequelize/SequelizeDeviceRepository'
import { SequelizeLocationRepository } from '../../../src/Contexts/Location/Location/infrastructure/sequelize/SequelizeLocationRepository'
import { SequelizeEmployeeRepository } from '../../../src/Contexts/employee/Employee/infrastructure/sequelize/SequelizeEmployeeRepository'
import { SequelizeAccessPolicyRepository } from '../../../src/Contexts/AccessControl/AccessPolicy/infrastructure/sequelize/SequelizeAccessPolicyRepository'
import { SequelizeUnidadRepository } from '../../../src/Contexts/employee/Unidad/infrastructure/sequelize/SequelizeUnidadRepository'
import { SequelizeTotalChangeLastThreMonthsByCategoryRepository } from '../../../src/Contexts/History/infrastructure/sequelize/SequelizeTotalChangeLastThreMonthsByCategory'
import { SequelizeSoftwareRepository } from '../../../src/Contexts/Software/Software/infrastructure/sequelize/SequelizeSoftwareRepository'
import { SequelizeSoftwareLicenseRepository } from '../../../src/Contexts/Software/SoftwareLicense/infrastructure/sequelize/SequelizeSoftwareLicenseRepository'
import { SequelizeSoftwareAssignmentRepository } from '../../../src/Contexts/Software/SoftwareAssignment/infrastructure/sequelize/SequelizeSoftwareAssignmentRepository'
import { SequelizeManualRepository } from '../../../src/Contexts/KnowledgeBase/Manual/infrastructure/sequelize/SequelizeManualRepository'
import { SequelizeKnownErrorRepository } from '../../../src/Contexts/KnowledgeBase/KnownError/infrastructure/sequelize/SequelizeKnownErrorRepository'
import {
	ManualFormatEnum,
	ManualStatusEnum,
	ManualTypeEnum
} from '../../../src/Contexts/KnowledgeBase/Manual/domain/entity/Manual.dto'
import {
	KnownErrorSeverityEnum,
	KnownErrorStatusEnum
} from '../../../src/Contexts/KnowledgeBase/KnownError/domain/entity/KnownError.dto'
import { SoftwareAssigner } from '../../../src/Contexts/Software/SoftwareAssignment/application/SoftwareAssigner'
import { SoftwareUnassigner } from '../../../src/Contexts/Software/SoftwareAssignment/application/SoftwareUnassigner'
import { SequelizeCargoRepository } from '../../../src/Contexts/employee/Cargo/infrastructure/sequelize/SequelizeCargoRepository'
import { SequelizeCategoryRepository } from '../../../src/Contexts/Category/Category/infrastructure/Sequelize/SequelizeCategoryRepository'
import { SequelizeUserRepository } from '../../../src/Contexts/User/user/infrastructure/persistance/Sequelize/SequelizeUserRepository'
import { SequelizeTodoRepository } from '../../../src/Contexts/Todo/infrastructure/sequelize/SequelizeTodoRepository'
import { TodoCreator } from '../../../src/Contexts/Todo/application/TodoCreator'
import { TodoFinder } from '../../../src/Contexts/Todo/application/TodoFinder'
import { TodoFinderAll } from '../../../src/Contexts/Todo/application/TodoFinderAll'
import { TodoUpdater } from '../../../src/Contexts/Todo/application/TodoUpdater'
import { TodoClaimer } from '../../../src/Contexts/Todo/application/TodoClaimer'
import { TodoChecklistManager } from '../../../src/Contexts/Todo/application/TodoChecklistManager'
import { TodoCommentCreator } from '../../../src/Contexts/Todo/application/TodoCommentCreator'
import { TaskPriorityEnum } from '../../../src/Contexts/Todo/domain/valueObject/TaskPriority'
import { TaskStatusEnum } from '../../../src/Contexts/Todo/domain/valueObject/TaskStatus'
import { TaskVisibilityEnum } from '../../../src/Contexts/Todo/domain/valueObject/TaskVisibility'
import { type TodoCurrentUser } from '../../../src/Contexts/Todo/domain/entity/Todo.dto'
import { ADMIN_ROLE_ID, STANDARD_ROLE_ID } from '../../../src/Contexts/User/Role/domain/RoleOptions'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { SequelizeSoftwareProfileRepository } from '../../../src/Contexts/Software/SoftwareProfile/infrastructure/sequelize/SequelizeSoftwareProfileRepository'
import { SoftwareProfileCreator } from '../../../src/Contexts/Software/SoftwareProfile/application/SoftwareProfileCreator'
import { SoftwareProfileUpdater } from '../../../src/Contexts/Software/SoftwareProfile/application/SoftwareProfileUpdater'
import { SoftwareProfileApplier } from '../../../src/Contexts/Software/SoftwareProfile/application/SoftwareProfileApplier'
import { DeviceSoftwareComplianceChecker } from '../../../src/Contexts/Software/SoftwareProfile/application/DeviceSoftwareComplianceChecker'
import { CreateAntivirusTaskOnDeviceDeployed } from '../../../src/Contexts/Software/SoftwareAssignment/application/CreateAntivirusTaskOnDeviceDeployed'
import { CompleteAntivirusTaskOnSoftwareAssigned } from '../../../src/Contexts/Software/SoftwareAssignment/application/CompleteAntivirusTaskOnSoftwareAssigned'
import { SoftwareAssignedDomainEvent } from '../../../src/Contexts/Software/SoftwareAssignment/domain/event/SoftwareAssignmentEvents'
import { DeviceCreatedDomainEvent } from '../../../src/Contexts/Device/Device/domain/event/DeviceCreatedDomainEvent'
import { COMPUTER_CATEGORIES } from '../../../src/Contexts/Device/Device/domain/service/DeviceConsistencyValidator'
import { StatusOptions } from '../../../src/Contexts/Device/Status/domain/StatusOptions'
import { SettingsFinder } from '../../../src/Contexts/AppSettings/application/SettingsFinder'
import { SequelizeSettingsRepository } from '../../../src/Contexts/AppSettings/infrastructure/persistence/sequelize/SequelizeSettingsRepository'
import { AppSettingKeys } from '../../../src/Contexts/AppSettings/domain/entity/SettingsKeys'
import { SequelizeTicketCatalogRepository } from '../../../src/Contexts/Ticket/Catalog/infrastructure/sequelize/SequelizeTicketCatalogRepository'
import { SequelizeTicketRepository } from '../../../src/Contexts/Ticket/Ticket/infrastructure/sequelize/SequelizeTicketRepository'
import {
	TicketActivityTypeEnum,
	TicketPriorityEnum,
	TicketRoutingModeEnum,
	TicketSlaStatusEnum,
	TicketStatusEnum,
	TicketTypeEnum,
	TicketVisibilityScopeEnum
} from '../../../src/Contexts/Ticket/domain/TicketEnums'
import { type Logger } from '../../../src/Contexts/Shared/domain/Logger'
import { type NotificationMailer } from '../../../src/Contexts/Shared/domain/NotificationMailer'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'
import { type JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'

const RUN_DB_TESTS = process.env.RUN_DB_INTEGRATION_TESTS === 'true'
const describeDb = RUN_DB_TESTS ? describe : describe.skip

const noopCacheRepo: CacheRepository = {
	get: async () => null,
	set: async () => {},
	del: async () => {},
	delByPattern: async () => {}
}

describeDb('PostgreSQL Real Integration Tests (inventory_test)', () => {
	const cache = new CacheService({ cacheRepository: noopCacheRepo })
	const mockEventBus: EventBus = {
		publish: jest.fn().mockResolvedValue(undefined),
		addSubscribers: jest.fn()
	}

	const ids = {
		mainCatId: MainCategoryList.COMPUTER,
		mainScreensCatId: MainCategoryList.SCREENS,
		catComputerId: CategoryValues.COMPUTADORAS,
		catMonitorId: CategoryValues.MONITORES,
		brandId: randomUUID(),
		modelCompId: randomUUID(),
		modelMonId: randomUUID(),
		statusInUseId: '1',
		adminRegionId: 'AR-1',
		regionId: 'REG-1',
		stateId: 'ST-1',
		cityId: randomUUID(),
		typeOfSiteId: 'TOS-1',
		siteId: randomUUID(),
		locationStatusId: 'LS-1',
		locationId: randomUUID(),
		cargoId: randomUUID(),
		unidadId: randomUUID(),
		employeeId: randomUUID(),
		userId: randomUUID(),
		roleId: 1,
		permId: randomUUID(),
		permGroupId: randomUUID(),
		accessPolicyId: randomUUID(),
		memRamTypeId: 'DDR4',
		hdCapId: '512',
		hdTypeId: 'SSD',
		procId: randomUUID(),
		osFamilyId: 'win',
		osId: '1',
		osArqId: '64',
		compDeviceId: randomUUID(),
		monDeviceId: randomUUID(),
		softwareId: randomUUID(),
		licenseId: randomUUID()
	}

	let unidadRepo: SequelizeUnidadRepository
	let deviceRepo: SequelizeDeviceRepository
	let locationRepo: SequelizeLocationRepository
	let employeeRepo: SequelizeEmployeeRepository
	let accessPolicyRepo: SequelizeAccessPolicyRepository
	let historyDashboardRepo: SequelizeTotalChangeLastThreMonthsByCategoryRepository
	let softwareAssigner: SoftwareAssigner
	let softwareUnassigner: SoftwareUnassigner

	beforeAll(async () => {
		if (!config.postgres.dbName.endsWith('_test')) {
			throw new Error(
				`Safety abort: PostgreSQL integration tests require a *_test DB, got '${config.postgres.dbName}'`
			)
		}

		await sequelize.authenticate()
		await initializeModels(sequelize)
		try {
			await sequelize.sync({ force: true })
		} catch (syncError) {
			const e = syncError as { message?: string; parent?: { message?: string }; sql?: string }
			throw new Error(`Sync failed: ${e.message} | ${e.parent?.message ?? ''} | SQL: ${e.sql ?? ''}`)
		}

		const m = sequelize.models
		await m.MainCategory.create({ id: ids.mainCatId, name: 'Computación' })
		await m.MainCategory.create({ id: ids.mainScreensCatId, name: 'Pantallas' })
		await m.Category.create({ id: ids.catComputerId, name: 'Computadoras', mainCategoryId: ids.mainCatId })
		await m.Category.create({ id: ids.catMonitorId, name: 'Monitores', mainCategoryId: ids.mainScreensCatId })
		await m.Brand.create({ id: ids.brandId, name: 'Dell' })
		await m.Status.create({ id: ids.statusInUseId, name: 'En Uso' })

		await m.MemoryRamType.create({ id: ids.memRamTypeId, name: 'DDR4' })
		await m.HardDriveCapacity.create({ id: ids.hdCapId, name: 512 })
		await m.HardDriveType.create({ id: ids.hdTypeId, name: 'NVMe SSD' })
		await m.Processor.create({
			id: ids.procId,
			productCollection: 'Core i7',
			numberModel: '12700',
			name: 'Intel Core i7-12700',
			cores: 12,
			threads: true,
			frequency: '2.1 GHz'
		})
		await m.OperatingSystemFamily.create({ id: ids.osFamilyId, name: 'Windows' })
		await m.OperatingSystemVersion.create({
			id: ids.osId,
			name: 'Windows 11 Pro 23H2',
			operatingSystemFamilyId: ids.osFamilyId
		})
		await m.OperatingSystemArq.create({ id: ids.osArqId, name: 'x64' })

		await m.Model.create({
			id: ids.modelCompId,
			name: 'OptiPlex 7000',
			categoryId: ids.catComputerId,
			brandId: ids.brandId,
			generic: false
		})
		await m.ModelComputer.create({
			id: randomUUID(),
			modelSeriesId: ids.modelCompId,
			categoryId: ids.catComputerId,
			memoryRamTypeId: ids.memRamTypeId,
			memoryRamSlotQuantity: 2,
			hasBluetooth: true,
			hasWifiAdapter: true,
			hasDVI: false,
			hasHDMI: true,
			hasVGA: false
		})
		await m.Model.create({
			id: ids.modelMonId,
			name: 'Dell P2422H',
			categoryId: ids.catMonitorId,
			brandId: ids.brandId,
			generic: false
		})

		await m.AdministrativeRegion.create({ id: ids.adminRegionId, name: 'Capital' })
		await m.Region.create({ id: ids.regionId, name: 'Metropolitana', administrativeRegionId: ids.adminRegionId })
		await m.State.create({ id: ids.stateId, name: 'Distrito Capital', regionId: ids.regionId })
		await m.City.create({ id: ids.cityId, name: 'Caracas', stateId: ids.stateId })
		await m.TypeOfSite.create({ id: ids.typeOfSiteId, name: 'Sede Principal' })
		await m.Site.create({ id: ids.siteId, name: 'Torre BNC', cityId: ids.cityId, address: 'Av. Principal' })
		await m.LocationStatus.create({ id: ids.locationStatusId, name: 'Activa' })
		await m.Location.create({
			id: ids.locationId,
			name: 'Piso 4 TI',
			typeOfSiteId: ids.typeOfSiteId,
			siteId: ids.siteId,
			locationStatusId: ids.locationStatusId,
			subnet: '10.20.30.0/24',
			version: 0
		})

		await m.Cargo.create({ id: ids.cargoId, name: 'Analista TI' })
		await m.Unidad.create({ id: ids.unidadId, name: 'Infraestructura', level: 1, isUnitActive: true })
		await m.Employee.create({
			id: ids.employeeId,
			userName: 'jdoe',
			type: EmployeeTypesEnum.REGULAR,
			name: 'John',
			lastName: 'Doe',
			email: 'jdoe@corp.test',
			isStillWorking: true,
			locationId: ids.locationId,
			unidadId: ids.unidadId,
			cargoId: ids.cargoId,
			employeeCode: 1001,
			version: 0
		})

		await m.Role.create({ id: ids.roleId, name: 'Admin' })
		await m.User.create({
			id: ids.userId,
			employeeId: ids.employeeId,
			roleId: String(ids.roleId),
			status: UserStatusEnum.ACTIVE,
			password: 'hashed-password-placeholder-for-db-test-1234567890123456',
			passwordNeverExpires: true,
			failedAttemps: 0,
			passwordHistory: []
		})

		await m.Permission.create({ id: ids.permId, name: 'devices:read', description: 'Read devices' })
		await m.PermissionGroup.create({ id: ids.permGroupId, name: 'TI Base', description: 'Base TI group' })
		await m.AccessPolicy.create({
			id: ids.accessPolicyId,
			name: 'Politica TI',
			roleId: ids.roleId,
			cargoId: ids.cargoId,
			unidadId: ids.unidadId,
			priority: 10,
			allowedCategoryIds: [ids.catComputerId],
			version: 0
		})

		await m.Device.create({
			id: ids.compDeviceId,
			serial: 'SER-PC-001',
			activo: 'ACT-PC-001',
			statusId: ids.statusInUseId,
			categoryId: ids.catComputerId,
			brandId: ids.brandId,
			modelId: ids.modelCompId,
			employeeId: ids.employeeId,
			locationId: ids.locationId,
			version: 0
		})
		await m.DeviceComputer.create({
			id: ids.compDeviceId,
			deviceId: ids.compDeviceId,
			categoryId: ids.catComputerId,
			computerName: 'BNC-PC-001',
			processorId: ids.procId,
			memoryRam: ['8', '8'],
			memoryRamCapacity: 16,
			hardDriveCapacityId: ids.hdCapId,
			hardDriveTypeId: ids.hdTypeId,
			operatingSystemId: ids.osId,
			operatingSystemArqId: ids.osArqId,
			macAddress: 'AA:BB:CC:DD:EE:FF',
			ipAddress: '10.20.30.40'
		})

		await m.Device.create({
			id: ids.monDeviceId,
			serial: 'SER-MON-001',
			activo: 'ACT-MON-001',
			statusId: ids.statusInUseId,
			categoryId: ids.catMonitorId,
			brandId: ids.brandId,
			modelId: ids.modelMonId,
			employeeId: ids.employeeId,
			locationId: ids.locationId,
			parentDeviceId: ids.compDeviceId,
			version: 0
		})

		await m.History.create({
			id: randomUUID(),
			entityType: historyEntityTypes.DEVICE,
			entityId: ids.compDeviceId,
			deviceId: ids.compDeviceId,
			userId: ids.userId,
			employeeId: ids.employeeId,
			action: acionTypes.CREATE,
			oldData: {},
			newData: { serial: 'SER-PC-001' }
		})
		await m.History.create({
			id: randomUUID(),
			entityType: historyEntityTypes.DEVICE,
			entityId: ids.monDeviceId,
			deviceId: ids.monDeviceId,
			userId: ids.userId,
			employeeId: ids.employeeId,
			action: acionTypes.CREATE,
			oldData: {},
			newData: { serial: 'SER-MON-001' }
		})

		await m.Software.create({
			id: ids.softwareId,
			name: 'LibreOffice Test',
			publisher: 'TDF',
			softwareType: SoftwareTypeEnum.OFFICE,
			licenseModel: SoftwareLicenseModelEnum.VOLUME,
			approvalStatus: SoftwareApprovalStatusEnum.APPROVED,
			isActive: true,
			version: 0
		})
		await m.SoftwareLicense.create({
			id: ids.licenseId,
			softwareId: ids.softwareId,
			contractCode: 'LIC-TEST-1',
			totalSeats: 1,
			status: SoftwareLicenseStatusEnum.ACTIVE,
			version: 0
		})

		unidadRepo = new SequelizeUnidadRepository({ cache })
		deviceRepo = new SequelizeDeviceRepository({ cache, unidadRepository: unidadRepo })
		locationRepo = new SequelizeLocationRepository({ cache })
		employeeRepo = new SequelizeEmployeeRepository({ cache, unidadRepository: unidadRepo })
		accessPolicyRepo = new SequelizeAccessPolicyRepository({ cache })
		historyDashboardRepo = new SequelizeTotalChangeLastThreMonthsByCategoryRepository({ cache })

		softwareAssigner = new SoftwareAssigner({
			softwareRepository: new SequelizeSoftwareRepository({ cache }),
			softwareLicenseRepository: new SequelizeSoftwareLicenseRepository({ cache }),
			softwareAssignmentRepository: new SequelizeSoftwareAssignmentRepository({ cache }),
			deviceRepository: deviceRepo,
			employeeRepository: employeeRepo,
			eventBus: mockEventBus
		})
		softwareUnassigner = new SoftwareUnassigner({
			softwareAssignmentRepository: new SequelizeSoftwareAssignmentRepository({ cache }),
			eventBus: mockEventBus
		})
	}, 30000)

	afterAll(async () => {
		await sequelize.close()
	})

	it('executes real PostgreSQL joins, INET casts, peripheral relations and city sorting in DeviceAssociation & LocationAssociation', async () => {
		const deviceCriteria = Criteria.fromPrimitives(
			[{ field: 'ipAddress', operator: Operator.CONTAINS, value: '10.20.30' }],
			'cityId',
			'asc',
			10,
			1
		)
		const deviceRes = await deviceRepo.matching(deviceCriteria)
		expect(deviceRes.total).toBe(1)
		expect(deviceRes.data[0].id).toBe(ids.compDeviceId)
		expect(deviceRes.data[0].peripherals).toHaveLength(1)
		expect(deviceRes.data[0].peripherals?.[0].id).toBe(ids.monDeviceId)
		expect(deviceRes.data[0].location?.site?.city?.name).toBe('Caracas')

		const child = await deviceRepo.findById(ids.monDeviceId)
		expect(child?.parentDevice?.id).toBe(ids.compDeviceId)

		const comp = await deviceRepo.findById(ids.compDeviceId)
		expect(comp?.location?.site?.city?.state?.region?.administrativeRegion?.name).toBe('Capital')

		const locCriteria = Criteria.fromPrimitives(
			[{ field: 'subnet', operator: Operator.CONTAINS, value: '10.20.30' }],
			undefined,
			undefined,
			10,
			1
		)
		const locRes = await locationRepo.searchAll(locCriteria)
		expect(locRes.total).toBe(1)
		expect(locRes.data[0].id).toBe(ids.locationId)
	})

	it('enforces atomic optimistic concurrency version checks in PostgreSQL across Device, Employee, Location and AccessPolicy', async () => {
		// Device
		const dev = await deviceRepo.findById(ids.monDeviceId)
		expect(dev).not.toBeNull()
		await deviceRepo.save({
			id: ids.monDeviceId,
			statusId: ids.statusInUseId,
			categoryId: ids.catMonitorId,
			brandId: ids.brandId,
			modelId: ids.modelMonId,
			employeeId: ids.employeeId,
			locationId: ids.locationId,
			serial: 'SER-MON-001',
			activo: 'ACT-MON-001',
			observation: 'Primera edicion',
			stockNumber: null,
			parentDeviceId: ids.compDeviceId,
			version: dev!.version
		})
		await expect(
			deviceRepo.save({
				id: ids.monDeviceId,
				statusId: ids.statusInUseId,
				categoryId: ids.catMonitorId,
				brandId: ids.brandId,
				modelId: ids.modelMonId,
				employeeId: ids.employeeId,
				locationId: ids.locationId,
				serial: 'SER-MON-001',
				activo: 'ACT-MON-001',
				observation: 'Edicion obsoleta',
				stockNumber: null,
				parentDeviceId: ids.compDeviceId,
				version: dev!.version
			})
		).rejects.toThrow(OptimisticConcurrencyError)

		// Employee
		const emp = await employeeRepo.findById(ids.employeeId)
		await employeeRepo.save({ ...emp!, name: 'John Updated', version: emp!.version })
		await expect(employeeRepo.save({ ...emp!, name: 'Stale', version: emp!.version })).rejects.toThrow(
			OptimisticConcurrencyError
		)

		// Location
		const loc = await locationRepo.findById(ids.locationId)
		await locationRepo.save({ ...loc!, name: 'Piso 4 TI Updated', version: loc!.version })
		await expect(locationRepo.save({ ...loc!, name: 'Stale', version: loc!.version })).rejects.toThrow(
			OptimisticConcurrencyError
		)

		// AccessPolicy
		const pol = await accessPolicyRepo.findById(ids.accessPolicyId)
		await accessPolicyRepo.save({
			id: pol!.id,
			name: 'Politica TI Updated',
			roleId: pol!.roleId,
			cargoId: pol!.cargoId,
			unidadId: pol!.unidadId,
			priority: pol!.priority,
			allowedCategoryIds: pol!.allowedCategoryIds,
			permissionsGroups: [],
			version: pol!.version
		})
		await expect(
			accessPolicyRepo.save({
				id: pol!.id,
				name: 'Stale',
				roleId: pol!.roleId,
				cargoId: pol!.cargoId,
				unidadId: pol!.unidadId,
				priority: pol!.priority,
				allowedCategoryIds: pol!.allowedCategoryIds,
				permissionsGroups: [],
				version: pol!.version
			})
		).rejects.toThrow(OptimisticConcurrencyError)
	})

	it('filters HistoryDashboard PostgreSQL aggregation strictly by allowedCategoryIds', async () => {
		const onlyComputers = await historyDashboardRepo.run({
			months: 2,
			allowedCategoryIds: [ids.catComputerId]
		})
		expect(onlyComputers).toHaveLength(1)
		expect(onlyComputers[0]).toMatchObject({ Computadoras: 1 })
		expect((onlyComputers[0] as Record<string, unknown>).Monitores).toBeUndefined()

		const allCategories = await historyDashboardRepo.run({
			months: 2,
			allowedCategoryIds: null
		})
		expect(allCategories[0]).toMatchObject({ Computadoras: 1, Monitores: 1 })
	})

	it('enforces SoftwareLicense seat quota and unassign flow inside PostgreSQL transactions', async () => {
		const actor = { sub: ids.userId } as JwtPayloadUser
		await softwareAssigner.run({
			params: {
				softwareId: ids.softwareId,
				softwareLicenseId: ids.licenseId,
				deviceId: ids.compDeviceId,
				installedVersion: '24.8'
			},
			user: actor
		})

		await expect(
			softwareAssigner.run({
				params: {
					softwareId: ids.softwareId,
					softwareLicenseId: ids.licenseId,
					deviceId: ids.monDeviceId
				},
				user: actor
			})
		).rejects.toThrow(InvalidArgumentError)

		const licenseRepo = new SequelizeSoftwareLicenseRepository({ cache })
		const assignRepo = new SequelizeSoftwareAssignmentRepository({ cache })
		const activeCount = await licenseRepo.countActiveAssignments(ids.licenseId)
		expect(activeCount).toBe(1)

		const list = await assignRepo.searchAll(
			Criteria.fromPrimitives([{ field: 'softwareLicenseId', operator: Operator.EQUAL, value: ids.licenseId }])
		)
		await softwareUnassigner.run({ id: list.data[0].id })
		expect(await licenseRepo.countActiveAssignments(ids.licenseId)).toBe(0)
	})

	it('persists encrypted PRIVATE Todos and team/claim/checklist workflows in PostgreSQL', async () => {
		const todoRepo = new SequelizeTodoRepository({ cache })
		const userRepo = new SequelizeUserRepository({ cache })
		const todoCreator = new TodoCreator({
			todoRepository: todoRepo,
			userRepository: userRepo,
			deviceRepository: deviceRepo,
			locationRepository: locationRepo,
			employeeRepository: employeeRepo,
			unidadRepository: unidadRepo,
			eventBus: mockEventBus
		})
		const todoFinder = new TodoFinder({ todoRepository: todoRepo })
		const todoFinderAll = new TodoFinderAll({ todoRepository: todoRepo })
		const todoUpdater = new TodoUpdater({
			todoRepository: todoRepo,
			userRepository: userRepo,
			eventBus: mockEventBus
		})
		const todoClaimer = new TodoClaimer({ todoRepository: todoRepo, eventBus: mockEventBus })
		const checklistMgr = new TodoChecklistManager({ todoRepository: todoRepo })
		const commentCreator = new TodoCommentCreator({ todoRepository: todoRepo })

		const adminOtherId = randomUUID()
		const adminOtherEmpId = randomUUID()
		await sequelize.models.Employee.create({
			id: adminOtherEmpId,
			userName: 'admin2',
			type: EmployeeTypesEnum.REGULAR,
			name: 'Admin',
			lastName: 'Two',
			email: 'admin2@corp.test',
			isStillWorking: true,
			locationId: ids.locationId,
			unidadId: ids.unidadId,
			cargoId: ids.cargoId,
			employeeCode: 1002,
			version: 0
		})
		await sequelize.models.User.create({
			id: adminOtherId,
			employeeId: adminOtherEmpId,
			roleId: String(ids.roleId),
			status: UserStatusEnum.ACTIVE,
			password: 'hashed-password-placeholder-for-db-test-1234567890123456',
			passwordNeverExpires: true,
			failedAttemps: 0,
			passwordHistory: []
		})

		const ownerUser: TodoCurrentUser = {
			userId: ids.userId,
			roleId: String(STANDARD_ROLE_ID),
			unidadId: ids.unidadId,
			accessibleUnidadIds: [ids.unidadId],
			isAdmin: false
		}
		const adminOtherUser: TodoCurrentUser = {
			userId: adminOtherId,
			roleId: String(ADMIN_ROLE_ID),
			unidadId: null,
			isAdmin: true
		}

		const priv = await todoCreator.run({
			params: {
				title: 'Clave maestra VPN',
				description: 'Rotar secreto cada 90 días',
				visibility: TaskVisibilityEnum.PRIVATE,
				priority: TaskPriorityEnum.HIGH
			},
			currentUser: ownerUser
		})

		const [rawRows] = (await sequelize.query('SELECT title, description, is_encrypted FROM tasks WHERE id = $1', {
			bind: [priv.id]
		})) as [Array<{ title: string; description: string; is_encrypted: boolean }>, unknown]

		expect(rawRows[0].is_encrypted).toBe(true)
		expect(rawRows[0].title.startsWith('enc:v1:')).toBe(true)
		expect(rawRows[0].title).not.toContain('VPN')
		expect(rawRows[0].description.startsWith('enc:v1:')).toBe(true)

		await expect(todoFinder.run({ id: priv.id, currentUser: adminOtherUser })).rejects.toThrow(ForbiddenError)
		const adminList = await todoFinderAll.run(Criteria.fromPrimitives([]), adminOtherUser)
		expect(adminList.data.some(t => t.id === priv.id)).toBe(false)

		const decrypted = await todoFinder.run({ id: priv.id, currentUser: ownerUser })
		expect(decrypted.title).toBe('Clave maestra VPN')
		expect(decrypted.description).toBe('Rotar secreto cada 90 días')

		await expect(
			todoUpdater.run({ id: priv.id, params: { title: 'Otro', version: 99 }, currentUser: ownerUser })
		).rejects.toThrow(OptimisticConcurrencyError)

		await todoUpdater.run({
			id: priv.id,
			params: { title: 'Clave VPN actualizada', version: 0 },
			currentUser: ownerUser
		})
		const afterUpdate = await todoFinder.run({ id: priv.id, currentUser: ownerUser })
		expect(afterUpdate.title).toBe('Clave VPN actualizada')
		expect(afterUpdate.version).toBe(1)

		const teamTask = await todoCreator.run({
			params: {
				title: 'Inspección switch Piso 4',
				description: 'Revisar puerto uplink',
				visibility: TaskVisibilityEnum.TEAM,
				unidadId: ids.unidadId,
				deviceId: ids.compDeviceId
			},
			currentUser: adminOtherUser
		})
		await todoClaimer.run({ id: teamTask.id, currentUser: ownerUser, startImmediately: true })
		await checklistMgr.addItem({ todoId: teamTask.id, label: 'Verificar enlace fibra', currentUser: ownerUser })
		await commentCreator.run({ todoId: teamTask.id, body: 'Enlace estable a 1Gbps', currentUser: ownerUser })

		const teamFetched = await todoFinder.run({ id: teamTask.id, currentUser: ownerUser })
		expect(teamFetched.status).toBe(TaskStatusEnum.IN_PROGRESS)
		expect(teamFetched.assignedTo).toBe(ids.userId)
		expect(teamFetched.checklistItems).toHaveLength(1)
		expect(teamFetched.comments).toHaveLength(1)
	})

	it('creates SoftwareProfile, reports non-compliance, applies missing profile software, and verifies compliance in PostgreSQL', async () => {
		const swProfileId = randomUUID()
		await sequelize.models.Software.create({
			id: swProfileId,
			name: 'Bitdefender Endpoint Test',
			publisher: 'Bitdefender',
			softwareType: SoftwareTypeEnum.ANTIVIRUS,
			licenseModel: SoftwareLicenseModelEnum.SUBSCRIPTION,
			approvalStatus: SoftwareApprovalStatusEnum.APPROVED,
			isActive: true,
			version: 0
		})

		const profileRepo = new SequelizeSoftwareProfileRepository({ cache })
		const swRepo = new SequelizeSoftwareRepository({ cache })
		const licRepo = new SequelizeSoftwareLicenseRepository({ cache })
		const assignRepo = new SequelizeSoftwareAssignmentRepository({ cache })
		const cargoRepo = new SequelizeCargoRepository({ cache })
		const catRepo = new SequelizeCategoryRepository({ cache })

		const profileCreator = new SoftwareProfileCreator({
			softwareProfileRepository: profileRepo,
			softwareRepository: swRepo,
			softwareLicenseRepository: licRepo,
			cargoRepository: cargoRepo,
			categoryRepository: catRepo,
			eventBus: mockEventBus
		})
		const profileUpdater = new SoftwareProfileUpdater({
			softwareProfileRepository: profileRepo,
			softwareRepository: swRepo,
			softwareLicenseRepository: licRepo,
			cargoRepository: cargoRepo,
			categoryRepository: catRepo,
			eventBus: mockEventBus
		})
		const profileApplier = new SoftwareProfileApplier({
			softwareProfileRepository: profileRepo,
			deviceRepository: deviceRepo,
			employeeRepository: employeeRepo,
			softwareAssignmentRepository: assignRepo,
			softwareAssigner,
			eventBus: mockEventBus
		})
		const complianceChecker = new DeviceSoftwareComplianceChecker({
			softwareProfileRepository: profileRepo,
			deviceRepository: deviceRepo,
			employeeRepository: employeeRepo,
			softwareAssignmentRepository: assignRepo
		})

		const createdProfile = await profileCreator.run({
			name: 'Estándar Analista TI',
			description: 'Paquete base de seguridad',
			isBaseDefault: false,
			cargoIds: [ids.cargoId],
			categoryIds: [ids.catComputerId],
			items: [{ softwareId: swProfileId, isRequired: true }]
		})

		const beforeReport = await complianceChecker.run({ deviceId: ids.compDeviceId })
		expect(beforeReport.isCompliant).toBe(false)
		expect(beforeReport.missingRequired.map(m => m.softwareId)).toContain(swProfileId)

		const applied = await profileApplier.run({
			deviceId: ids.compDeviceId,
			user: { sub: ids.userId } as JwtPayloadUser
		})
		expect(applied.appliedSoftwareIds).toContain(swProfileId)

		const afterReport = await complianceChecker.run({ deviceId: ids.compDeviceId })
		expect(afterReport.isCompliant).toBe(true)
		expect(afterReport.missingRequired).toHaveLength(0)

		await expect(
			profileUpdater.run({ id: createdProfile.id, params: { name: 'Stale', version: 99 } })
		).rejects.toThrow(OptimisticConcurrencyError)
	})

	it('persists Software, SoftwareLicense, Manual and KnownError with N:M relations and atomic optimistic concurrency in PostgreSQL', async () => {
		const swRepo = new SequelizeSoftwareRepository({ cache })
		const licRepo = new SequelizeSoftwareLicenseRepository({ cache })
		const manualRepo = new SequelizeManualRepository({ cache })
		const knownErrorRepo = new SequelizeKnownErrorRepository({ cache })

		// 1) Software con compatibleOsFamilies (tabla puente software_os_compatibility)
		const swId = randomUUID()
		await swRepo.save({
			id: swId,
			name: '7-Zip Enterprise Test',
			publisher: 'Igor Pavlov',
			softwareType: SoftwareTypeEnum.UTILITY,
			licenseModel: SoftwareLicenseModelEnum.OPEN_SOURCE,
			approvalStatus: SoftwareApprovalStatusEnum.APPROVED,
			officialUrl: 'https://www.7-zip.org',
			description: 'Compresor estándar',
			isActive: true,
			version: 0,
			compatibleOsFamilies: [ids.osFamilyId]
		})
		const swFound = await swRepo.findById(swId)
		expect(swFound?.version).toBe(0)
		expect(swFound?.compatibleOsFamilies?.map(o => o.id)).toEqual([ids.osFamilyId])

		await swRepo.save({
			id: swId,
			name: '7-Zip Enterprise Test',
			publisher: 'Igor Pavlov',
			softwareType: SoftwareTypeEnum.UTILITY,
			licenseModel: SoftwareLicenseModelEnum.OPEN_SOURCE,
			approvalStatus: SoftwareApprovalStatusEnum.APPROVED,
			officialUrl: 'https://www.7-zip.org',
			description: 'Compresor estándar v2',
			isActive: true,
			version: 0,
			compatibleOsFamilies: [ids.osFamilyId]
		})
		const swUpdated = await swRepo.findById(swId)
		expect(swUpdated?.version).toBe(1)

		await expect(
			swRepo.save({
				id: swId,
				name: '7-Zip Stale',
				publisher: 'Igor Pavlov',
				softwareType: SoftwareTypeEnum.UTILITY,
				licenseModel: SoftwareLicenseModelEnum.OPEN_SOURCE,
				approvalStatus: SoftwareApprovalStatusEnum.APPROVED,
				officialUrl: null,
				description: null,
				isActive: true,
				version: 0,
				compatibleOsFamilies: [ids.osFamilyId]
			})
		).rejects.toThrow(OptimisticConcurrencyError)

		// 2) SoftwareLicense concurrencia atómica
		const licId = randomUUID()
		await licRepo.save({
			id: licId,
			softwareId: swId,
			licenseKey: 'KEY-123',
			contractCode: 'CTR-001',
			totalSeats: 10,
			purchaseDate: '2026-01-01',
			expirationDate: '2027-01-01',
			status: SoftwareLicenseStatusEnum.ACTIVE,
			notes: 'Inicial',
			version: 0
		})
		await licRepo.save({
			id: licId,
			softwareId: swId,
			licenseKey: 'KEY-123',
			contractCode: 'CTR-001',
			totalSeats: 20,
			purchaseDate: '2026-01-01',
			expirationDate: '2027-01-01',
			status: SoftwareLicenseStatusEnum.ACTIVE,
			notes: 'Ampliada',
			version: 0
		})
		const licUpdated = await licRepo.findById(licId)
		expect(licUpdated?.version).toBe(1)
		await expect(
			licRepo.save({
				id: licId,
				softwareId: swId,
				licenseKey: 'KEY-123',
				contractCode: 'CTR-001',
				totalSeats: 5,
				purchaseDate: '2026-01-01',
				expirationDate: '2027-01-01',
				status: SoftwareLicenseStatusEnum.ACTIVE,
				notes: 'Stale',
				version: 0
			})
		).rejects.toThrow(OptimisticConcurrencyError)

		// 3) Manual con las 4 relaciones N:M
		const manualId = randomUUID()
		await manualRepo.save({
			id: manualId,
			title: 'Manual Instalación 7-Zip Test',
			slug: `manual-7zip-test-${manualId.slice(0, 8)}`,
			summary: 'Guía rápida',
			manualType: ManualTypeEnum.INSTALLATION,
			format: ManualFormatEnum.MARKDOWN,
			content: '# Pasos\n1. Instalar 7-Zip',
			filePath: null,
			originalFileName: null,
			fileSizeBytes: null,
			mimeType: null,
			documentVersion: '1.0',
			status: ManualStatusEnum.PUBLISHED,
			authorUserId: ids.userId,
			updatedByUserId: ids.userId,
			publishedAt: new Date(),
			version: 0,
			categoryIds: [ids.catComputerId],
			modelIds: [ids.modelCompId],
			softwareIds: [ids.softwareId],
			operatingSystemFamilyIds: [ids.osFamilyId]
		})
		const manualFound = await manualRepo.findById(manualId)
		expect(manualFound?.version).toBe(0)
		expect(manualFound?.categories?.map(c => c.id)).toEqual([ids.catComputerId])
		expect(manualFound?.models?.map(m => m.id)).toEqual([ids.modelCompId])
		expect(manualFound?.softwares?.map(s => s.id)).toEqual([ids.softwareId])
		expect(manualFound?.operatingSystemFamilies?.map(o => o.id)).toEqual([ids.osFamilyId])

		await manualRepo.save({
			id: manualId,
			title: 'Manual Instalación 7-Zip Test v2',
			slug: manualFound!.slug,
			summary: 'Guía actualizada',
			manualType: ManualTypeEnum.INSTALLATION,
			format: ManualFormatEnum.MARKDOWN,
			content: '# Pasos\n1. Instalar 7-Zip\n2. Verificar',
			filePath: null,
			originalFileName: null,
			fileSizeBytes: null,
			mimeType: null,
			documentVersion: '1.1',
			status: ManualStatusEnum.PUBLISHED,
			authorUserId: ids.userId,
			updatedByUserId: ids.userId,
			publishedAt: manualFound!.publishedAt,
			version: 0,
			categoryIds: [ids.catComputerId],
			modelIds: [ids.modelCompId],
			softwareIds: [ids.softwareId],
			operatingSystemFamilyIds: [ids.osFamilyId]
		})
		const manualUpdated = await manualRepo.findById(manualId)
		expect(manualUpdated?.version).toBe(1)
		await expect(
			manualRepo.save({
				id: manualId,
				title: 'Manual Stale',
				slug: manualFound!.slug,
				summary: null,
				manualType: ManualTypeEnum.INSTALLATION,
				format: ManualFormatEnum.MARKDOWN,
				content: '# Stale',
				filePath: null,
				originalFileName: null,
				fileSizeBytes: null,
				mimeType: null,
				documentVersion: '1.2',
				status: ManualStatusEnum.DRAFT,
				authorUserId: ids.userId,
				updatedByUserId: ids.userId,
				publishedAt: null,
				version: 0,
				categoryIds: [ids.catComputerId]
			})
		).rejects.toThrow(OptimisticConcurrencyError)

		// 4) KnownError con las 4 relaciones N:M
		const knownErrorId = randomUUID()
		const keCode = `KE-TEST-${knownErrorId.slice(0, 6).toUpperCase()}`
		await knownErrorRepo.save({
			id: knownErrorId,
			code: keCode,
			technicalCode: 'ERR-7Z-01',
			title: 'Error extracción ZIP largo',
			symptoms: 'Falla al descomprimir rutas largas',
			rootCause: 'Límite MAX_PATH en Windows',
			resolutionSteps: 'Habilitar rutas largas o usar 7-Zip actualizado',
			workaround: 'Copiar a raíz C:\\',
			severity: KnownErrorSeverityEnum.MEDIUM,
			status: KnownErrorStatusEnum.ACTIVE,
			occurrenceCount: 1,
			reportedByUserId: ids.userId,
			verifiedByUserId: ids.userId,
			version: 0,
			categoryIds: [ids.catComputerId],
			modelIds: [ids.modelCompId],
			softwareIds: [ids.softwareId],
			operatingSystemFamilyIds: [ids.osFamilyId]
		})
		const keFound = await knownErrorRepo.findById(knownErrorId)
		expect(keFound?.version).toBe(0)
		expect(keFound?.categories?.map(c => c.id)).toEqual([ids.catComputerId])
		expect(keFound?.models?.map(m => m.id)).toEqual([ids.modelCompId])
		expect(keFound?.softwares?.map(s => s.id)).toEqual([ids.softwareId])
		expect(keFound?.operatingSystemFamilies?.map(o => o.id)).toEqual([ids.osFamilyId])

		await knownErrorRepo.save({
			id: knownErrorId,
			code: keCode,
			technicalCode: 'ERR-7Z-01',
			title: 'Error extracción ZIP largo v2',
			symptoms: 'Falla al descomprimir rutas largas',
			rootCause: 'Límite MAX_PATH en Windows',
			resolutionSteps: 'Actualizar a 7-Zip >= 24',
			workaround: 'Copiar a raíz C:\\',
			severity: KnownErrorSeverityEnum.HIGH,
			status: KnownErrorStatusEnum.ACTIVE,
			occurrenceCount: 2,
			reportedByUserId: ids.userId,
			verifiedByUserId: ids.userId,
			version: 0,
			categoryIds: [ids.catComputerId],
			modelIds: [ids.modelCompId],
			softwareIds: [ids.softwareId],
			operatingSystemFamilyIds: [ids.osFamilyId]
		})
		const keUpdated = await knownErrorRepo.findById(knownErrorId)
		expect(keUpdated?.version).toBe(1)
		await expect(
			knownErrorRepo.save({
				id: knownErrorId,
				code: keCode,
				technicalCode: 'ERR-7Z-01',
				title: 'Stale KE',
				symptoms: 'Síntomas stale',
				rootCause: null,
				resolutionSteps: 'Pasos stale',
				workaround: null,
				severity: KnownErrorSeverityEnum.LOW,
				status: KnownErrorStatusEnum.DRAFT,
				occurrenceCount: 1,
				reportedByUserId: ids.userId,
				verifiedByUserId: null,
				version: 0,
				categoryIds: [ids.catComputerId]
			})
		).rejects.toThrow(OptimisticConcurrencyError)
	})

	it('queries pending antivirus devices (NOT EXISTS + INET cast) and runs auto-task creation/completion lifecycle in PostgreSQL', async () => {
		const m = sequelize.models
		const securityUnidadId = randomUUID()
		const antivirusSoftwareId = randomUUID()
		const compDevice2Id = randomUUID()
		const now = new Date()

		await m.Unidad.create({ id: securityUnidadId, name: 'Seguridad Datos Test', level: 1, isUnitActive: true })
		await m.Software.create({
			id: antivirusSoftwareId,
			name: 'ESET Endpoint DB Test',
			publisher: 'ESET',
			softwareType: SoftwareTypeEnum.ANTIVIRUS,
			licenseModel: SoftwareLicenseModelEnum.SUBSCRIPTION,
			approvalStatus: SoftwareApprovalStatusEnum.APPROVED,
			isActive: true,
			version: 0
		})
		await m.Device.create({
			id: compDevice2Id,
			serial: 'SER-PC-AV-002',
			activo: 'ACT-PC-AV-002',
			statusId: StatusOptions.INUSE,
			categoryId: ids.catComputerId,
			brandId: ids.brandId,
			modelId: ids.modelCompId,
			employeeId: ids.employeeId,
			locationId: ids.locationId,
			version: 0
		})
		await m.DeviceComputer.create({
			id: compDevice2Id,
			deviceId: compDevice2Id,
			categoryId: ids.catComputerId,
			computerName: 'BNC-PC-AV-002',
			processorId: ids.procId,
			memoryRam: ['8', '8'],
			memoryRamCapacity: 16,
			hardDriveCapacityId: ids.hdCapId,
			hardDriveTypeId: ids.hdTypeId,
			operatingSystemId: ids.osId,
			operatingSystemArqId: ids.osArqId,
			macAddress: 'AA:BB:CC:DD:EE:02',
			ipAddress: '10.20.30.55'
		})

		await m.setting.bulkCreate([
			{
				key: AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_ALERT_ENABLED,
				value: 'true',
				type: 'boolean',
				name: 'AV Alert Enabled',
				description: 'Test',
				group: 'security_compliance',
				isEditable: true,
				isProtected: false
			},
			{
				key: AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_UNIDAD_ID,
				value: securityUnidadId,
				type: 'string',
				name: 'AV Security Unidad',
				description: 'Test',
				group: 'security_compliance',
				isEditable: true,
				isProtected: false
			}
		])

		const softwareRepo = new SequelizeSoftwareRepository({ cache })
		const assignmentRepo = new SequelizeSoftwareAssignmentRepository({ cache })
		const todoRepo = new SequelizeTodoRepository({ cache })
		const settingsRepo = new SequelizeSettingsRepository({ cache })
		const settingsFinder = new SettingsFinder({ settingsRepository: settingsRepo })
		const mockLogger: Logger = { info: jest.fn(), error: jest.fn(), debug: jest.fn() }
		const mockMailer: NotificationMailer = { send: jest.fn().mockResolvedValue(undefined) }

		// 1) Bandeja de pendientes incluye ambos PCs y excluye monitor
		const allPending = await assignmentRepo.findDevicesMissingSoftware({
			softwareType: SoftwareTypeEnum.ANTIVIRUS,
			categoryIds: COMPUTER_CATEGORIES,
			statusIds: [StatusOptions.INUSE],
			page: 1,
			pageSize: 25
		})
		expect(allPending.availableTargetSoftware.some(s => s.id === antivirusSoftwareId)).toBe(true)
		expect(allPending.data.map(d => d.id)).toContain(compDevice2Id)
		expect(allPending.data.map(d => d.id)).not.toContain(ids.compDeviceId)
		expect(allPending.data.map(d => d.id)).not.toContain(ids.monDeviceId)

		// 2) Búsqueda por INET cast a TEXT funciona en Postgres real
		const byIp = await assignmentRepo.findDevicesMissingSoftware({
			softwareType: SoftwareTypeEnum.ANTIVIRUS,
			categoryIds: COMPUTER_CATEGORIES,
			statusIds: [StatusOptions.INUSE],
			search: '10.20.30.55',
			page: 1,
			pageSize: 25
		})
		expect(byIp.total).toBe(1)
		expect(byIp.data[0].id).toBe(compDevice2Id)

		// 3) Suscriptor crea tarea [Antivirus] en PostgreSQL y es idempotente
		const onDeployed = new CreateAntivirusTaskOnDeviceDeployed({
			settingsFinder,
			softwareAssignmentRepository: assignmentRepo,
			todoRepository: todoRepo,
			eventBus: mockEventBus,
			notificationMailer: mockMailer,
			logger: mockLogger
		})
		const deployEvent = new DeviceCreatedDomainEvent({
			aggregateId: compDevice2Id,
			userId: ids.userId,
			serial: 'SER-PC-AV-002',
			activo: 'ACT-PC-AV-002',
			device: {
				id: compDevice2Id,
				serial: 'SER-PC-AV-002',
				activo: 'ACT-PC-AV-002',
				statusId: StatusOptions.INUSE,
				categoryId: ids.catComputerId,
				brandId: ids.brandId,
				modelId: ids.modelCompId,
				employeeId: ids.employeeId,
				locationId: ids.locationId,
				observation: null,
				stockNumber: null,
				parentDeviceId: null
			},
			occurredOn: now
		})
		await onDeployed.on(deployEvent)
		await onDeployed.on(deployEvent)

		const createdTask = await todoRepo.findOpenTaskByDeviceAndUnidad({
			deviceId: compDevice2Id,
			unidadId: securityUnidadId,
			titlePrefix: '[Antivirus]'
		})
		expect(createdTask).not.toBeNull()
		expect(createdTask?.status).toBe(TaskStatusEnum.PENDING)

		// 4) Al asignar el antivirus, sale de la bandeja y la tarea se completa automáticamente
		await softwareAssigner.run({
			params: {
				softwareId: antivirusSoftwareId,
				softwareLicenseId: null,
				deviceId: compDevice2Id,
				employeeId: null,
				installedVersion: '11.1',
				notes: 'Instalación DB test'
			},
			user: { sub: ids.userId, roleId: String(ids.roleId) } as JwtPayloadUser
		})
		expect(
			await assignmentRepo.hasActiveSoftwareForDevice({
				deviceId: compDevice2Id,
				softwareType: SoftwareTypeEnum.ANTIVIRUS
			})
		).toBe(true)

		const afterAssignPending = await assignmentRepo.findDevicesMissingSoftware({
			softwareType: SoftwareTypeEnum.ANTIVIRUS,
			categoryIds: COMPUTER_CATEGORIES,
			statusIds: [StatusOptions.INUSE],
			search: '10.20.30.55',
			page: 1,
			pageSize: 25
		})
		expect(afterAssignPending.total).toBe(0)

		const onAssigned = new CompleteAntivirusTaskOnSoftwareAssigned({
			settingsFinder,
			softwareRepository: softwareRepo,
			todoRepository: todoRepo,
			eventBus: mockEventBus
		})
		await onAssigned.on(
			new SoftwareAssignedDomainEvent({
				aggregateId: randomUUID(),
				softwareId: antivirusSoftwareId,
				deviceId: compDevice2Id,
				employeeId: null
			})
		)

		expect(
			await todoRepo.findOpenTaskByDeviceAndUnidad({
				deviceId: compDevice2Id,
				unidadId: securityUnidadId,
				titlePrefix: '[Antivirus]'
			})
		).toBeNull()
		const closedTask = await todoRepo.findById(createdTask!.id, ids.userId)
		expect(closedTask?.status).toBe(TaskStatusEnum.DONE)
	})

	it('persists TicketCatalog tree, Ticket lifecycle, optimistic concurrency and dashboard metrics in PostgreSQL', async () => {
		const catalogRepo = new SequelizeTicketCatalogRepository()
		const ticketRepo = new SequelizeTicketRepository()
		const now = new Date()

		const areaId = randomUUID()
		const categoryId = randomUUID()
		const templateId = randomUUID()
		const ticketId = randomUUID()

		await catalogRepo.createArea({
			id: areaId,
			code: 'TI-DB',
			name: 'Soporte TI DB Test',
			description: 'Área de prueba PostgreSQL',
			isActive: true,
			sortOrder: 1,
			version: 0
		})
		await catalogRepo.createCategory({
			id: categoryId,
			areaId,
			name: 'Hardware DB Test',
			description: null,
			defaultUnidadId: ids.unidadId,
			isActive: true,
			sortOrder: 1,
			version: 0
		})
		await catalogRepo.createTemplate({
			id: templateId,
			categoryId,
			name: 'Revisión Equipo DB Test',
			description: null,
			type: TicketTypeEnum.INCIDENT,
			defaultPriority: TicketPriorityEnum.MEDIUM,
			firstResponseMinutes: 60,
			resolutionMinutes: 240,
			routingMode: TicketRoutingModeEnum.FIXED_UNIT,
			defaultUnidadId: ids.unidadId,
			allowFirstContactResolution: false,
			allowSelfClaim: true,
			allowSelfUnitCreation: true,
			requiresApproval: false,
			approverStrategy: null,
			approverUnidadId: null,
			approverUserId: null,
			visibilityScope: TicketVisibilityScopeEnum.ALL_USERS,
			allowedCreatorUnidadIds: [],
			requiresDevice: false,
			requiresLocation: false,
			formSchema: [],
			defaultChecklist: ['Diagnosticar equipo'],
			suggestedManualIds: [],
			suggestedKnownErrorIds: [],
			isActive: true,
			sortOrder: 1,
			version: 0
		})

		const tree = await catalogRepo.findCatalogTree()
		const createdArea = tree.find(a => a.id === areaId)
		expect(createdArea?.categories[0]?.templates[0]?.id).toBe(templateId)

		const code = await ticketRepo.nextCode(2026)
		expect(code).toBe('TK-2026-00001')

		const createdDetail = await ticketRepo.createWithInitialRecords({
			ticket: {
				id: ticketId,
				code,
				parentTicketId: null,
				templateId,
				areaId,
				categoryId,
				type: TicketTypeEnum.INCIDENT,
				priority: TicketPriorityEnum.MEDIUM,
				status: TicketStatusEnum.OPEN,
				title: 'Equipo lento DB test',
				description: 'Prueba de persistencia real en PostgreSQL',
				reporterUserId: ids.userId,
				affectedEmployeeId: ids.employeeId,
				assignedUnidadId: ids.unidadId,
				assignedToUserId: null,
				locationId: ids.locationId,
				locationDetail: null,
				contactPhone: null,
				deviceId: ids.compDeviceId,
				softwareId: null,
				knownErrorId: null,
				customFields: {},
				firstResponseDueAt: new Date(now.getTime() + 60 * 60_000),
				firstRespondedAt: null,
				resolutionDueAt: new Date(now.getTime() + 4 * 60 * 60_000),
				resolvedAt: null,
				closedAt: null,
				slaPausedAt: null,
				slaPausedMinutes: 0,
				slaStatus: TicketSlaStatusEnum.ON_TRACK,
				resolutionSummary: null,
				cancellationReason: null,
				autoCloseAt: null,
				csatRating: null,
				csatComment: null,
				csatExpiresAt: null,
				resolvedByFirstContact: false,
				version: 0,
				createdAt: now,
				updatedAt: now
			},
			approval: null,
			checklistTitles: ['Diagnosticar equipo'],
			activity: {
				actorUserId: ids.userId,
				activityType: TicketActivityTypeEnum.CREATED,
				description: 'Ticket creado en prueba DB',
				metadata: {}
			}
		})
		expect(createdDetail.checklist).toHaveLength(1)
		expect(createdDetail.activities).toHaveLength(1)

		const foundDetail = await ticketRepo.findDetailById(ticketId, { includeInternalComments: true })
		expect(foundDetail?.code).toBe('TK-2026-00001')

		const listed = await ticketRepo.list({
			view: 'queue',
			actorUserId: ids.userId,
			actorUnidadId: ids.unidadId,
			accessibleUnidadIds: [ids.unidadId],
			isAdmin: false,
			canManageCrossUnit: false,
			page: 1,
			pageSize: 10
		})
		expect(listed.data.some(t => t.id === ticketId)).toBe(true)

		// Concurrencia optimista 0 -> 1 y conflicto con versión obsoleta 0
		const updated = await ticketRepo.save(
			{
				...foundDetail!,
				status: TicketStatusEnum.IN_PROGRESS,
				assignedToUserId: ids.userId,
				version: 1,
				updatedAt: new Date()
			},
			0,
			{
				actorUserId: ids.userId,
				activityType: TicketActivityTypeEnum.CLAIMED,
				description: 'Ticket tomado',
				metadata: {}
			}
		)
		expect(updated.version).toBe(1)
		expect(updated.status).toBe(TicketStatusEnum.IN_PROGRESS)

		await expect(
			ticketRepo.save(
				{
					...updated,
					status: TicketStatusEnum.RESOLVED,
					version: 2,
					updatedAt: new Date()
				},
				0
			)
		).rejects.toThrow(OptimisticConcurrencyError)

		const metrics = await ticketRepo.getDashboardMetrics({
			accessibleUnidadIds: [],
			isAdmin: true,
			canManageCrossUnit: true
		})
		expect(metrics.totals.total).toBeGreaterThanOrEqual(1)
		expect(metrics.totals.inProgress).toBeGreaterThanOrEqual(1)
	})

	it('sorts Location by all nested geographic and catalog fields with pagination, accurate totals, hydrated ispLinks, and ispLinkId filters', async () => {
		const m = sequelize.models
		const secondAdminRegionId = 'AR-2'
		const secondRegionId = 'REG-2'
		const secondStateId = 'ST-2'
		const secondCityId = randomUUID()
		const secondTypeOfSiteId = 'TOS-2'
		const secondLocationStatusId = 'LS-2'
		const secondSiteId = randomUUID()
		const secondLocationId = randomUUID()
		const ispId1 = randomUUID()
		const ispId2 = randomUUID()

		try {
			await m.AdministrativeRegion.create({ id: secondAdminRegionId, name: 'Occidente' })
			await m.Region.create({
				id: secondRegionId,
				name: 'Andes',
				administrativeRegionId: secondAdminRegionId
			})
			await m.State.create({ id: secondStateId, name: 'Zulia', regionId: secondRegionId })
			await m.City.create({ id: secondCityId, name: 'Maracaibo', stateId: secondStateId })
			await m.TypeOfSite.create({ id: secondTypeOfSiteId, name: 'Agencia' })
			await m.LocationStatus.create({ id: secondLocationStatusId, name: 'Cerrada' })
			await m.Site.create({
				id: secondSiteId,
				name: 'Agencia Centro',
				cityId: secondCityId,
				address: 'Av. Bella Vista'
			})
			await m.Location.create({
				id: secondLocationId,
				name: 'Agencia Maracaibo',
				typeOfSiteId: secondTypeOfSiteId,
				siteId: secondSiteId,
				locationStatusId: secondLocationStatusId,
				subnet: '10.90.1.0/24',
				version: 0
			})
			await m.ISPLink.create({ id: ispId1, name: 'CANTV' })
			await m.ISPLink.create({ id: ispId2, name: 'Inter' })

			const loc1 = (await m.Location.findByPk(ids.locationId)) as unknown as {
				setIspLinks: (ids: string[]) => Promise<void>
			}
			const loc2 = (await m.Location.findByPk(secondLocationId)) as unknown as {
				setIspLinks: (ids: string[]) => Promise<void>
			}
			await loc1.setIspLinks([ispId1])
			await loc2.setIspLinks([ispId1, ispId2])

			// regionId ASC (Andes -> Metropolitana) and DESC (Metropolitana -> Andes) with pageSize: 1
			const regionAscP1 = await locationRepo.searchAll(Criteria.fromPrimitives([], 'regionId', 'ASC', 1, 1))
			const regionAscP2 = await locationRepo.matching(Criteria.fromPrimitives([], 'regionId', 'ASC', 1, 2))
			expect(regionAscP1.total).toBe(2)
			expect(regionAscP1.data).toHaveLength(1)
			expect(regionAscP1.data[0].id).toBe(secondLocationId)
			expect(regionAscP1.data[0].ispLinks.map(l => l.name).sort()).toEqual(['CANTV', 'Inter'])

			expect(regionAscP2.total).toBe(2)
			expect(regionAscP2.data).toHaveLength(1)
			expect(regionAscP2.data[0].id).toBe(ids.locationId)
			expect(regionAscP2.data[0].ispLinks.map(l => l.name)).toEqual(['CANTV'])

			const regionDescP1 = await locationRepo.searchAll(Criteria.fromPrimitives([], 'regionId', 'DESC', 1, 1))
			expect(regionDescP1.total).toBe(2)
			expect(regionDescP1.data[0].id).toBe(ids.locationId)

			// Verify remaining geographic and catalog orderBy fields with pagination
			const expectedFirstAsc: Array<{ field: string; firstId: string }> = [
				{ field: 'administrativeRegionId', firstId: ids.locationId }, // Capital < Occidente
				{ field: 'stateId', firstId: ids.locationId }, // Distrito Capital < Zulia
				{ field: 'cityId', firstId: ids.locationId }, // Caracas < Maracaibo
				{ field: 'siteId', firstId: secondLocationId }, // Agencia Centro < Torre BNC
				{ field: 'typeOfSiteId', firstId: secondLocationId }, // Agencia < Sede Principal
				{ field: 'locationStatusId', firstId: ids.locationId } // Activa < Cerrada
			]
			for (const { field, firstId } of expectedFirstAsc) {
				const res = await locationRepo.searchAll(Criteria.fromPrimitives([], field, 'ASC', 1, 1))
				expect(res.total).toBe(2)
				expect(res.data[0].id).toBe(firstId)
			}

			// Filter by ispLinkId (EQUAL and IN) combined with regionId ordering and pagination
			const eqRes = await locationRepo.matching(
				Criteria.fromPrimitives(
					[{ field: 'ispLinkId', operator: Operator.EQUAL, value: ispId2 }],
					'regionId',
					'ASC',
					10,
					1
				)
			)
			expect(eqRes.total).toBe(1)
			expect(eqRes.data[0].id).toBe(secondLocationId)
			expect(eqRes.data[0].ispLinks.map(l => l.name).sort()).toEqual(['CANTV', 'Inter'])

			const inRes = await locationRepo.searchAll(
				Criteria.fromPrimitives(
					[{ field: 'ispLinkId', operator: Operator.IN, value: `${ispId1},${ispId2}` }],
					'regionId',
					'ASC',
					10,
					1
				)
			)
			expect(inRes.total).toBe(2)
			expect(inRes.data.map(l => l.id)).toEqual([secondLocationId, ids.locationId])
		} finally {
			const loc1 = (await m.Location.findByPk(ids.locationId)) as unknown as {
				setIspLinks: (ids: string[]) => Promise<void>
			} | null
			if (loc1) {
				await loc1.setIspLinks([])
			}
			await m.Location.destroy({ where: { id: secondLocationId } })
			await m.ISPLink.destroy({ where: { id: [ispId1, ispId2] } })
			await m.Site.destroy({ where: { id: secondSiteId } })
			await m.City.destroy({ where: { id: secondCityId } })
			await m.State.destroy({ where: { id: secondStateId } })
			await m.Region.destroy({ where: { id: secondRegionId } })
			await m.AdministrativeRegion.destroy({ where: { id: secondAdminRegionId } })
			await m.TypeOfSite.destroy({ where: { id: secondTypeOfSiteId } })
			await m.LocationStatus.destroy({ where: { id: secondLocationStatusId } })
		}
	})
})

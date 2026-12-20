import { randomUUID } from 'node:crypto'
import { type UserAuthorizationService } from '../../../../../src/Contexts/AccessControl/AccessPolicy/application/UserAuthorizationService'
import { DeviceSearchByCriteria } from '../../../../../src/Contexts/Device/Device/application/DeviceByCriteriaSearcher'
import { DeviceCreator } from '../../../../../src/Contexts/Device/Device/application/DeviceCreator'
import { DeviceFinder } from '../../../../../src/Contexts/Device/Device/application/DeviceFinder'
import { DeviceRemover } from '../../../../../src/Contexts/Device/Device/application/DeviceRemover'
import { DeviceUpdater } from '../../../../../src/Contexts/Device/Device/application/DeviceUpdater'
import { type DeviceRepository } from '../../../../../src/Contexts/Device/Device/domain/repository/DeviceRepository'
import { StatusOptions } from '../../../../../src/Contexts/Device/Status/domain/StatusOptions'
import { type StatusRepository } from '../../../../../src/Contexts/Device/Status/domain/repository/StatusRepository'
import { type EmployeeRepository } from '../../../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type HardDriveCapacityRepository } from '../../../../../src/Contexts/Features/HardDrive/HardDriveCapacity/domain/repository/HardDriveCapacityRepository'
import { type HardDriveTypeRepository } from '../../../../../src/Contexts/Features/HardDrive/HardDriveType/domain/repository/HardDriveTypeRepository'
import { type OperatingSystemRepository } from '../../../../../src/Contexts/Features/OperatingSystem/OperatingSystem/domain/repository/OperatingSystemRepository'
import { type OperatingSystemArqRepository } from '../../../../../src/Contexts/Features/OperatingSystem/OperatingSystemArq/domain/repository/OperatingSystemArqRepository'
import { type ProcessorRepository } from '../../../../../src/Contexts/Features/Processor/domain/repository/ProcessorRepository'
import { type HistoryEnricher } from '../../../../../src/Contexts/History/domain/service/HistoryEnricher'
import { type LocationRepository } from '../../../../../src/Contexts/Location/Location/domain/repository/LocationRepository'
import { TypeOfSiteList } from '../../../../../src/Contexts/Location/TypeOfSite/domain/TypeOfSiteList'
import { type ModelSeriesRepository } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import { Criteria } from '../../../../../src/Contexts/Shared/domain/criteria/Criteria'
import { Operator } from '../../../../../src/Contexts/Shared/domain/criteria/FilterOperator'
import { Filters } from '../../../../../src/Contexts/Shared/domain/criteria/Filters'
import { Order } from '../../../../../src/Contexts/Shared/domain/criteria/Order'
import { ForbiddenError } from '../../../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { OptimisticConcurrencyError } from '../../../../../src/Contexts/Shared/domain/errors/OptimisticConcurrencyError'
import { type EventBus } from '../../../../../src/Contexts/Shared/domain/event/EventBus'
import { type JwtPayloadUser } from '../../../../../src/Contexts/Auth/domain/service/GenerateToken'

describe('Device ABAC Scope, Restricted Fields & Optimistic Concurrency', () => {
	const user: JwtPayloadUser = {
		sub: randomUUID(),
		employeeId: randomUUID(),
		passwordChangeAt: new Date(),
		passwordNeverExpires: true,
		roleId: '2',
		cargoId: randomUUID(),
		unidadId: randomUUID(),
		iat: 0,
		iss: 'SoporteTecnicoBNC'
	}

	const storedRouter = {
		id: randomUUID(),
		serial: 'RTR-001',
		activo: 'ACT-001',
		statusId: StatusOptions.INUSE,
		categoryId: 'routers',
		brandId: randomUUID(),
		modelId: randomUUID(),
		employeeId: randomUUID(),
		locationId: randomUUID(),
		observation: 'Router principal',
		stockNumber: null,
		parentDeviceId: null,
		version: 3
	}

	const buildUpdater = ({
		allowedCategories = ['routers'],
		canEditImmutable = false
	}: {
		allowedCategories?: string[] | null
		canEditImmutable?: boolean
	}) => {
		const deviceRepository = {
			findById: jest.fn().mockResolvedValue(storedRouter),
			findByIds: jest.fn().mockResolvedValue([]),
			findByParentDeviceId: jest.fn().mockResolvedValue([]),
			searchBySerial: jest.fn().mockResolvedValue(null),
			searchByActivo: jest.fn().mockResolvedValue(null),
			searchBySerialAndBrand: jest.fn().mockResolvedValue(null),
			save: jest.fn().mockResolvedValue(undefined),
			remove: jest.fn().mockResolvedValue(undefined),
			matching: jest.fn().mockResolvedValue({ data: [storedRouter], total: 1 })
		} as unknown as jest.Mocked<DeviceRepository>

		const locationRepository = {
			findById: jest.fn().mockResolvedValue({
				id: storedRouter.locationId,
				typeOfSiteId: TypeOfSiteList.TORRE
			})
		} as unknown as jest.Mocked<LocationRepository>

		const modelSeriesRepository = {
			findById: jest.fn().mockResolvedValue({ id: storedRouter.modelId, generic: false })
		} as unknown as jest.Mocked<ModelSeriesRepository>

		const employeeRepository = {
			findById: jest.fn().mockResolvedValue({ id: storedRouter.employeeId, isStillWorking: true })
		} as unknown as jest.Mocked<EmployeeRepository>

		const statusRepository = {
			findById: jest.fn().mockResolvedValue({ id: StatusOptions.INUSE })
		} as unknown as jest.Mocked<StatusRepository>

		const userAuthorizationService = {
			ensureCategoryAccess: jest.fn(async (_user: JwtPayloadUser | undefined, categoryId: string) => {
				if (allowedCategories !== null && !allowedCategories.includes(categoryId)) {
					throw new ForbiddenError('Categoría no permitida')
				}
			}),
			hasPermission: jest.fn().mockResolvedValue(canEditImmutable),
			scopeCriteriaByCategories: jest.fn(async (_user: JwtPayloadUser | undefined, criteria: Criteria) => {
				if (allowedCategories === null) {
					return { criteria, isEmpty: false }
				}
				if (allowedCategories.length === 0) {
					return { criteria, isEmpty: true }
				}
				return {
					criteria: criteria.withFilters([
						{
							field: { value: 'categoryId' },
							operator: { value: Operator.IN },
							value: { value: allowedCategories.join(',') },
							toPrimitives: () => ({
								field: 'categoryId',
								operator: Operator.IN,
								value: allowedCategories.join(',')
							})
						} as never
					]),
					isEmpty: false
				}
			})
		} as unknown as jest.Mocked<UserAuthorizationService>

		const eventBus = {
			publish: jest.fn().mockResolvedValue(undefined)
		} as unknown as jest.Mocked<EventBus>

		const updater = new DeviceUpdater({
			deviceRepository,
			employeeRepository,
			hardDriveCapacityRepository: {} as HardDriveCapacityRepository,
			hardDriveTypeRepository: {} as HardDriveTypeRepository,
			operatingSystemRepository: {} as OperatingSystemRepository,
			operatingSystemArqRepository: {} as OperatingSystemArqRepository,
			processorRepository: {} as ProcessorRepository,
			statusRepository,
			locationRepository,
			modelSeriesRepository,
			eventBus,
			userAuthorizationService
		})

		return {
			deviceRepository,
			userAuthorizationService,
			updater,
			eventBus,
			locationRepository,
			modelSeriesRepository,
			employeeRepository,
			statusRepository
		}
	}

	it('should throw 409 OptimisticConcurrencyError when params.version does not match stored version', async () => {
		const { updater, deviceRepository } = buildUpdater({})

		await expect(
			updater.run({
				id: storedRouter.id,
				params: { observation: 'Cambio concurrente', version: 2 },
				user
			})
		).rejects.toThrow(OptimisticConcurrencyError)

		expect(deviceRepository.save).not.toHaveBeenCalled()
	})

	it('should persist version in repository save when params.version matches stored version', async () => {
		const { updater, deviceRepository } = buildUpdater({})

		await updater.run({
			id: storedRouter.id,
			params: { observation: 'Observación actualizada', serial: storedRouter.serial, version: 3 },
			user
		})

		expect(deviceRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({
				id: storedRouter.id,
				observation: 'Observación actualizada',
				version: 3
			})
		)
	})

	it('should reject changing serial, categoryId, brandId, or modelId without EDIT_IMMUTABLE_FIELDS permission', async () => {
		const { updater, deviceRepository } = buildUpdater({
			allowedCategories: ['routers', 'switches'],
			canEditImmutable: false
		})

		await expect(
			updater.run({
				id: storedRouter.id,
				params: { serial: 'RTR-999' },
				user
			})
		).rejects.toThrow(ForbiddenError)

		await expect(
			updater.run({
				id: storedRouter.id,
				params: { brandId: randomUUID() },
				user
			})
		).rejects.toThrow(ForbiddenError)

		await expect(
			updater.run({
				id: storedRouter.id,
				params: { categoryId: 'switches' },
				user
			})
		).rejects.toThrow(ForbiddenError)

		expect(deviceRepository.save).not.toHaveBeenCalled()
	})

	it('should allow changing restricted fields when user has EDIT_IMMUTABLE_FIELDS permission', async () => {
		const { updater, deviceRepository } = buildUpdater({
			allowedCategories: ['routers'],
			canEditImmutable: true
		})

		await updater.run({
			id: storedRouter.id,
			params: { serial: 'RTR-999', version: 3 },
			user
		})

		expect(deviceRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({
				serial: 'RTR-999',
				version: 3
			})
		)
	})

	it('should enforce ABAC allowedCategoryIds across DeviceCreator, DeviceFinder, DeviceRemover, and DeviceSearchByCriteria', async () => {
		const {
			deviceRepository,
			userAuthorizationService,
			eventBus,
			locationRepository,
			modelSeriesRepository,
			employeeRepository,
			statusRepository
		} = buildUpdater({ allowedCategories: ['switches'] })

		const creator = new DeviceCreator({
			deviceRepository,
			employeeRepository,
			hardDriveCapacityRepository: {} as HardDriveCapacityRepository,
			hardDriveTypeRepository: {} as HardDriveTypeRepository,
			operatingSystemRepository: {} as OperatingSystemRepository,
			operatingSystemArqRepository: {} as OperatingSystemArqRepository,
			processorRepository: {} as ProcessorRepository,
			statusRepository,
			locationRepository,
			modelSeriesRepository,
			eventBus,
			userAuthorizationService
		})

		await expect(
			creator.run({
				params: {
					serial: 'RTR-NEW',
					activo: 'ACT-NEW',
					statusId: StatusOptions.INUSE,
					categoryId: 'routers',
					brandId: randomUUID(),
					modelId: randomUUID(),
					employeeId: randomUUID(),
					locationId: randomUUID(),
					observation: '',
					stockNumber: null
				},
				user
			})
		).rejects.toThrow(ForbiddenError)

		const finder = new DeviceFinder({
			deviceRepository,
			historyEnricher: { execute: jest.fn().mockResolvedValue([]) } as unknown as HistoryEnricher,
			userAuthorizationService
		})
		await expect(finder.run({ id: storedRouter.id, user })).rejects.toThrow(ForbiddenError)

		const remover = new DeviceRemover({
			deviceRepository,
			eventBus,
			userAuthorizationService
		})
		await expect(remover.run({ id: storedRouter.id, user })).rejects.toThrow(ForbiddenError)

		const searcher = new DeviceSearchByCriteria({ deviceRepository, userAuthorizationService })
		await searcher.run(new Criteria(new Filters([]), Order.none(), 10, 1), user)
		expect(deviceRepository.matching).toHaveBeenCalledTimes(1)
		const passedCriteria = deviceRepository.matching.mock.calls[0][0]
		expect(passedCriteria.filters.toPrimitives()).toContainEqual({
			field: 'categoryId',
			operator: Operator.IN,
			value: 'switches'
		})
	})
})

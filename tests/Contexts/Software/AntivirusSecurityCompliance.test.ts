import { randomUUID } from 'node:crypto'
import { PendingSoftwareDevicesFinder } from '../../../src/Contexts/Software/SoftwareAssignment/application/PendingSoftwareDevicesFinder'
import {
	ANTIVIRUS_TASK_TITLE_PREFIX,
	CreateAntivirusTaskOnDeviceDeployed
} from '../../../src/Contexts/Software/SoftwareAssignment/application/CreateAntivirusTaskOnDeviceDeployed'
import { CompleteAntivirusTaskOnSoftwareAssigned } from '../../../src/Contexts/Software/SoftwareAssignment/application/CompleteAntivirusTaskOnSoftwareAssigned'
import { SoftwareAssignedDomainEvent } from '../../../src/Contexts/Software/SoftwareAssignment/domain/event/SoftwareAssignmentEvents'
import { type SoftwareAssignmentRepository } from '../../../src/Contexts/Software/SoftwareAssignment/domain/repository/SoftwareAssignmentRepository'
import { SoftwareTypeEnum } from '../../../src/Contexts/Software/Software/domain/entity/Software.dto'
import { type SoftwareRepository } from '../../../src/Contexts/Software/Software/domain/repository/SoftwareRepository'
import { DeviceCreatedDomainEvent } from '../../../src/Contexts/Device/Device/domain/event/DeviceCreatedDomainEvent'
import { DeviceUpdatedDomainEvent } from '../../../src/Contexts/Device/Device/domain/event/DeviceUpdatedDomainEvent'
import { COMPUTER_CATEGORIES } from '../../../src/Contexts/Device/Device/domain/service/DeviceConsistencyValidator'
import { CategoryValues } from '../../../src/Contexts/Category/Category/domain/CategoryOptions'
import { StatusOptions } from '../../../src/Contexts/Device/Status/domain/StatusOptions'
import { type DevicePrimitives } from '../../../src/Contexts/Device/Device/domain/dto/Device.dto'
import { type SettingsFinder } from '../../../src/Contexts/AppSettings/application/SettingsFinder'
import { AppSettingKeys } from '../../../src/Contexts/AppSettings/domain/entity/SettingsKeys'
import { type TodoRepository } from '../../../src/Contexts/Todo/domain/repository/TodoRepository'
import { TaskStatusEnum } from '../../../src/Contexts/Todo/domain/valueObject/TaskStatus'
import { TaskVisibilityEnum } from '../../../src/Contexts/Todo/domain/valueObject/TaskVisibility'
import { TaskPriorityEnum } from '../../../src/Contexts/Todo/domain/valueObject/TaskPriority'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'
import { type NotificationMailer } from '../../../src/Contexts/Shared/domain/NotificationMailer'
import { type Logger } from '../../../src/Contexts/Shared/domain/Logger'
import { type UserAuthorizationService } from '../../../src/Contexts/AccessControl/AccessPolicy/application/UserAuthorizationService'
import { type JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'

const buildDevice = (overrides: Partial<DevicePrimitives> = {}): DevicePrimitives => ({
	id: randomUUID(),
	serial: 'SN-PC-001',
	activo: 'ACT-100',
	statusId: StatusOptions.INUSE,
	categoryId: CategoryValues.COMPUTADORAS,
	brandId: randomUUID(),
	modelId: randomUUID(),
	employeeId: randomUUID(),
	locationId: randomUUID(),
	observation: null,
	stockNumber: null,
	parentDeviceId: null,
	...overrides
})

describe('Antivirus Security Compliance (Option C)', () => {
	const securityUnidadId = randomUUID()
	const actorUserId = randomUUID()
	const targetAntivirusId = randomUUID()

	describe('PendingSoftwareDevicesFinder', () => {
		it('defaults to ANTIVIRUS, COMPUTER_CATEGORIES, INUSE, and clamps pagination', async () => {
			const repo = {
				findDevicesMissingSoftware: jest.fn().mockResolvedValue({
					data: [],
					total: 0,
					page: 1,
					pageSize: 100,
					totalPages: 0,
					availableTargetSoftware: []
				})
			} as unknown as jest.Mocked<SoftwareAssignmentRepository>
			const authz = {
				resolveScope: jest.fn().mockResolvedValue({
					isAdmin: true,
					permissionGroupIds: null,
					allowedCategoryIds: null
				})
			} as unknown as jest.Mocked<UserAuthorizationService>

			const finder = new PendingSoftwareDevicesFinder({
				softwareAssignmentRepository: repo,
				userAuthorizationService: authz
			})

			await finder.run({
				page: 0,
				pageSize: 500,
				user: { sub: actorUserId, roleId: '1' } as JwtPayloadUser
			})

			expect(repo.findDevicesMissingSoftware).toHaveBeenCalledWith({
				softwareId: null,
				softwareType: SoftwareTypeEnum.ANTIVIRUS,
				categoryIds: COMPUTER_CATEGORIES,
				statusIds: [StatusOptions.INUSE],
				locationId: null,
				search: null,
				page: 1,
				pageSize: 100
			})
		})

		it('intersects requested categories with ABAC allowedCategoryIds and respects softwareId override', async () => {
			const repo = {
				findDevicesMissingSoftware: jest.fn().mockResolvedValue({
					data: [],
					total: 0,
					page: 1,
					pageSize: 25,
					totalPages: 0,
					availableTargetSoftware: []
				})
			} as unknown as jest.Mocked<SoftwareAssignmentRepository>
			const authz = {
				resolveScope: jest.fn().mockResolvedValue({
					isAdmin: false,
					permissionGroupIds: ['g1'],
					allowedCategoryIds: [CategoryValues.LAPTOPS]
				})
			} as unknown as jest.Mocked<UserAuthorizationService>

			const finder = new PendingSoftwareDevicesFinder({
				softwareAssignmentRepository: repo,
				userAuthorizationService: authz
			})

			await finder.run({
				softwareId: targetAntivirusId,
				categoryIds: [CategoryValues.COMPUTADORAS, CategoryValues.LAPTOPS],
				user: { sub: actorUserId, roleId: '2' } as JwtPayloadUser
			})

			expect(repo.findDevicesMissingSoftware).toHaveBeenCalledWith(
				expect.objectContaining({
					softwareId: targetAntivirusId,
					categoryIds: [CategoryValues.LAPTOPS]
				})
			)

			// Empty intersection when user has no allowed categories in requested list
			authz.resolveScope.mockResolvedValueOnce({
				isAdmin: false,
				permissionGroupIds: ['g1'],
				allowedCategoryIds: [CategoryValues.MONITORES]
			})
			await finder.run({
				categoryIds: [CategoryValues.COMPUTADORAS],
				user: { sub: actorUserId, roleId: '2' } as JwtPayloadUser
			})
			expect(repo.findDevicesMissingSoftware).toHaveBeenLastCalledWith(
				expect.objectContaining({
					categoryIds: []
				})
			)
		})
	})

	describe('CreateAntivirusTaskOnDeviceDeployed', () => {
		let settingsFinder: jest.Mocked<SettingsFinder>
		let softwareAssignmentRepository: jest.Mocked<SoftwareAssignmentRepository>
		let todoRepository: jest.Mocked<TodoRepository>
		let eventBus: jest.Mocked<EventBus>
		let notificationMailer: jest.Mocked<NotificationMailer>
		let logger: jest.Mocked<Logger>
		let subscriber: CreateAntivirusTaskOnDeviceDeployed

		const setupSettings = (overrides: Record<string, string | boolean> = {}) => {
			const map: Record<string, string | boolean> = {
				[AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_ALERT_ENABLED]: true,
				[AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_UNIDAD_ID]: securityUnidadId,
				[AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_SOFTWARE_ID]: '',
				[AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_NOTIFY_EMAIL]: '',
				...overrides
			}
			settingsFinder.findAsBoolean.mockImplementation(async ({ key, fallback }) =>
				typeof map[key] === 'boolean' ? (map[key] as boolean) : fallback
			)
			settingsFinder.findAsString.mockImplementation(async ({ key, fallback }) =>
				typeof map[key] === 'string' ? (map[key] as string) : fallback
			)
		}

		beforeEach(() => {
			settingsFinder = {
				findAsBoolean: jest.fn(),
				findAsString: jest.fn()
			} as unknown as jest.Mocked<SettingsFinder>
			softwareAssignmentRepository = {
				hasActiveSoftwareForDevice: jest.fn().mockResolvedValue(false)
			} as unknown as jest.Mocked<SoftwareAssignmentRepository>
			todoRepository = {
				findOpenTaskByDeviceAndUnidad: jest.fn().mockResolvedValue(null),
				save: jest.fn().mockResolvedValue(undefined)
			} as unknown as jest.Mocked<TodoRepository>
			eventBus = { publish: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<EventBus>
			notificationMailer = {
				send: jest.fn().mockResolvedValue(undefined)
			} as unknown as jest.Mocked<NotificationMailer>
			logger = { info: jest.fn(), error: jest.fn(), debug: jest.fn() } as unknown as jest.Mocked<Logger>

			setupSettings()
			subscriber = new CreateAntivirusTaskOnDeviceDeployed({
				settingsFinder,
				softwareAssignmentRepository,
				todoRepository,
				eventBus,
				notificationMailer,
				logger
			})
		})

		it('skips when suppressSecurityAlert is true (bulk import)', async () => {
			const device = buildDevice()
			await subscriber.on(
				new DeviceCreatedDomainEvent({
					aggregateId: device.id,
					userId: actorUserId,
					suppressSecurityAlert: true,
					serial: device.serial,
					activo: device.activo,
					device
				})
			)
			expect(todoRepository.save).not.toHaveBeenCalled()
		})

		it('skips when feature flag is disabled or security unidadId is missing', async () => {
			const device = buildDevice()
			setupSettings({ [AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_ALERT_ENABLED]: false })
			await subscriber.on(
				new DeviceCreatedDomainEvent({
					aggregateId: device.id,
					userId: actorUserId,
					serial: device.serial,
					activo: device.activo,
					device
				})
			)
			expect(todoRepository.save).not.toHaveBeenCalled()

			setupSettings({ [AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_UNIDAD_ID]: '' })
			await subscriber.on(
				new DeviceCreatedDomainEvent({
					aggregateId: device.id,
					userId: actorUserId,
					serial: device.serial,
					activo: device.activo,
					device
				})
			)
			expect(todoRepository.save).not.toHaveBeenCalled()
		})

		it('skips non-computer categories, non-INUSE devices, and updates that were already INUSE', async () => {
			const monitor = buildDevice({ categoryId: CategoryValues.MONITORES })
			await subscriber.on(
				new DeviceCreatedDomainEvent({
					aggregateId: monitor.id,
					userId: actorUserId,
					serial: monitor.serial,
					activo: monitor.activo,
					device: monitor
				})
			)

			const inStock = buildDevice({ statusId: StatusOptions.INALMACEN })
			await subscriber.on(
				new DeviceCreatedDomainEvent({
					aggregateId: inStock.id,
					userId: actorUserId,
					serial: inStock.serial,
					activo: inStock.activo,
					device: inStock
				})
			)

			const alreadyInUse = buildDevice({ statusId: StatusOptions.INUSE })
			await subscriber.on(
				new DeviceUpdatedDomainEvent({
					aggregateId: alreadyInUse.id,
					userId: actorUserId,
					serial: alreadyInUse.serial,
					activo: alreadyInUse.activo,
					oldEntity: alreadyInUse,
					newEntity: { ...alreadyInUse, observation: 'Nota menor' },
					changes: [{ field: 'observation', oldValue: null, newValue: 'Nota menor' }]
				})
			)

			expect(todoRepository.save).not.toHaveBeenCalled()
		})

		it('skips when device already has active antivirus or an open [Antivirus] task (idempotency)', async () => {
			const device = buildDevice()
			softwareAssignmentRepository.hasActiveSoftwareForDevice.mockResolvedValueOnce(true)
			await subscriber.on(
				new DeviceCreatedDomainEvent({
					aggregateId: device.id,
					userId: actorUserId,
					serial: device.serial,
					activo: device.activo,
					device
				})
			)
			expect(todoRepository.save).not.toHaveBeenCalled()

			todoRepository.findOpenTaskByDeviceAndUnidad.mockResolvedValueOnce({ id: randomUUID() } as never)
			await subscriber.on(
				new DeviceCreatedDomainEvent({
					aggregateId: device.id,
					userId: actorUserId,
					serial: device.serial,
					activo: device.activo,
					device
				})
			)
			expect(todoRepository.save).not.toHaveBeenCalled()
		})

		it('creates TEAM HIGH task and sends optional notification email on DeviceCreated (INUSE) and DeviceUpdated (INALMACEN -> INUSE)', async () => {
			setupSettings({
				[AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_NOTIFY_EMAIL]: 'seguridad@example.com'
			})
			const createdDevice = buildDevice({ serial: 'SN-NEW-01' })
			await subscriber.on(
				new DeviceCreatedDomainEvent({
					aggregateId: createdDevice.id,
					userId: actorUserId,
					serial: createdDevice.serial,
					activo: createdDevice.activo,
					device: createdDevice
				})
			)

			expect(todoRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					title: expect.stringContaining(`${ANTIVIRUS_TASK_TITLE_PREFIX}`),
					visibility: TaskVisibilityEnum.TEAM,
					priority: TaskPriorityEnum.HIGH,
					status: TaskStatusEnum.PENDING,
					unidadId: securityUnidadId,
					createdBy: actorUserId,
					deviceId: createdDevice.id,
					locationId: createdDevice.locationId,
					employeeId: createdDevice.employeeId
				})
			)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
			expect(notificationMailer.send).toHaveBeenCalledWith(
				expect.objectContaining({ to: 'seguridad@example.com' })
			)

			const oldDevice = buildDevice({ statusId: StatusOptions.INALMACEN, serial: 'SN-ACT-02' })
			const newDevice = { ...oldDevice, statusId: StatusOptions.INUSE }
			await subscriber.on(
				new DeviceUpdatedDomainEvent({
					aggregateId: oldDevice.id,
					userId: actorUserId,
					serial: newDevice.serial,
					activo: newDevice.activo,
					oldEntity: oldDevice,
					newEntity: newDevice,
					changes: [{ field: 'statusId', oldValue: StatusOptions.INALMACEN, newValue: StatusOptions.INUSE }]
				})
			)

			expect(todoRepository.save).toHaveBeenCalledTimes(2)
			expect(eventBus.publish).toHaveBeenCalledTimes(2)
			expect(notificationMailer.send).toHaveBeenCalledTimes(2)
		})
	})

	describe('CompleteAntivirusTaskOnSoftwareAssigned', () => {
		let settingsFinder: jest.Mocked<SettingsFinder>
		let softwareRepository: jest.Mocked<SoftwareRepository>
		let todoRepository: jest.Mocked<TodoRepository>
		let eventBus: jest.Mocked<EventBus>
		let subscriber: CompleteAntivirusTaskOnSoftwareAssigned

		beforeEach(() => {
			settingsFinder = {
				findAsString: jest.fn().mockImplementation(async ({ key }) => {
					if (key === AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_UNIDAD_ID) return securityUnidadId
					return ''
				})
			} as unknown as jest.Mocked<SettingsFinder>
			softwareRepository = {
				findById: jest.fn().mockResolvedValue({
					id: targetAntivirusId,
					name: 'ESET Endpoint',
					softwareType: SoftwareTypeEnum.ANTIVIRUS
				})
			} as unknown as jest.Mocked<SoftwareRepository>
			todoRepository = {
				findOpenTaskByDeviceAndUnidad: jest.fn(),
				save: jest.fn().mockResolvedValue(undefined)
			} as unknown as jest.Mocked<TodoRepository>
			eventBus = { publish: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<EventBus>

			subscriber = new CompleteAntivirusTaskOnSoftwareAssigned({
				settingsFinder,
				softwareRepository,
				todoRepository,
				eventBus
			})
		})

		it('completes open [Antivirus] task when an ANTIVIRUS software is assigned to the device', async () => {
			const deviceId = randomUUID()
			const openTaskId = randomUUID()
			todoRepository.findOpenTaskByDeviceAndUnidad.mockResolvedValueOnce({
				id: openTaskId,
				title: `${ANTIVIRUS_TASK_TITLE_PREFIX} Instalar antivirus en equipo SN-1`,
				description: 'Pendiente',
				parentId: null,
				batchId: null,
				status: TaskStatusEnum.PENDING,
				visibility: TaskVisibilityEnum.TEAM,
				priority: TaskPriorityEnum.HIGH,
				dueDate: null,
				unidadId: securityUnidadId,
				createdBy: actorUserId,
				assignedTo: null,
				deviceId,
				locationId: null,
				employeeId: null,
				isEncrypted: false,
				version: 0
			})

			await subscriber.on(
				new SoftwareAssignedDomainEvent({
					aggregateId: randomUUID(),
					softwareId: targetAntivirusId,
					deviceId,
					employeeId: null
				})
			)

			expect(todoRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					id: openTaskId,
					status: TaskStatusEnum.DONE
				})
			)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
		})

		it('ignores non-ANTIVIRUS software and assignments without deviceId', async () => {
			await subscriber.on(
				new SoftwareAssignedDomainEvent({
					aggregateId: randomUUID(),
					softwareId: targetAntivirusId,
					deviceId: null,
					employeeId: randomUUID()
				})
			)
			expect(todoRepository.findOpenTaskByDeviceAndUnidad).not.toHaveBeenCalled()

			softwareRepository.findById.mockResolvedValueOnce({
				id: randomUUID(),
				name: 'LibreOffice',
				softwareType: SoftwareTypeEnum.OFFICE
			} as never)
			await subscriber.on(
				new SoftwareAssignedDomainEvent({
					aggregateId: randomUUID(),
					softwareId: randomUUID(),
					deviceId: randomUUID(),
					employeeId: null
				})
			)
			expect(todoRepository.save).not.toHaveBeenCalled()
		})

		it('matches configured SECURITY_ANTIVIRUS_SOFTWARE_ID strictly when set', async () => {
			settingsFinder.findAsString.mockImplementation(async ({ key }) => {
				if (key === AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_UNIDAD_ID) return securityUnidadId
				if (key === AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_SOFTWARE_ID) return targetAntivirusId
				return ''
			})

			await subscriber.on(
				new SoftwareAssignedDomainEvent({
					aggregateId: randomUUID(),
					softwareId: randomUUID(),
					deviceId: randomUUID(),
					employeeId: null
				})
			)
			expect(todoRepository.findOpenTaskByDeviceAndUnidad).not.toHaveBeenCalled()
			expect(softwareRepository.findById).not.toHaveBeenCalled()
		})
	})
})

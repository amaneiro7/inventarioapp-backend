import { randomUUID } from 'node:crypto'
import { sequelize } from '../../../src/Contexts/Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { SoftwareCreator } from '../../../src/Contexts/Software/Software/application/SoftwareCreator'
import { SoftwareRemover } from '../../../src/Contexts/Software/Software/application/SoftwareRemover'
import { SoftwareUpdater } from '../../../src/Contexts/Software/Software/application/SoftwareUpdater'
import { SoftwareLicenseUpdater } from '../../../src/Contexts/Software/SoftwareLicense/application/SoftwareLicenseUpdater'
import { OptimisticConcurrencyError } from '../../../src/Contexts/Shared/domain/errors/OptimisticConcurrencyError'
import { SoftwareAssigner } from '../../../src/Contexts/Software/SoftwareAssignment/application/SoftwareAssigner'
import {
	SoftwareApprovalStatusEnum,
	SoftwareLicenseModelEnum,
	SoftwareTypeEnum
} from '../../../src/Contexts/Software/Software/domain/entity/Software.dto'
import { SoftwareLicenseStatusEnum } from '../../../src/Contexts/Software/SoftwareLicense/domain/entity/SoftwareLicense.dto'
import { StatusOptions } from '../../../src/Contexts/Device/Status/domain/StatusOptions'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { type SoftwareRepository } from '../../../src/Contexts/Software/Software/domain/repository/SoftwareRepository'
import { type SoftwareLicenseRepository } from '../../../src/Contexts/Software/SoftwareLicense/domain/repository/SoftwareLicenseRepository'
import { type SoftwareAssignmentRepository } from '../../../src/Contexts/Software/SoftwareAssignment/domain/repository/SoftwareAssignmentRepository'
import { type OperatingSystemFamilyRepository } from '../../../src/Contexts/Features/OperatingSystem/OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'
import { type DeviceRepository } from '../../../src/Contexts/Device/Device/domain/repository/DeviceRepository'
import { type EmployeeRepository } from '../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'
import { type JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'

describe('Software Context Application Use Cases', () => {
	const softwareId = randomUUID()
	const licenseId = randomUUID()
	const deviceId = randomUUID()
	const employeeId = randomUUID()
	const userId = randomUUID()

	const buildStoredSoftware = (overrides: Record<string, unknown> = {}) => ({
		id: softwareId,
		name: 'Microsoft Office 365',
		publisher: 'Microsoft',
		softwareType: SoftwareTypeEnum.OFFICE,
		licenseModel: SoftwareLicenseModelEnum.SUBSCRIPTION,
		approvalStatus: SoftwareApprovalStatusEnum.APPROVED,
		officialUrl: 'https://office.com',
		description: null,
		isActive: true,
		version: 0,
		compatibleOsFamilies: [{ id: 'windows-11', name: 'Windows 11' }],
		...overrides
	})

	const buildStoredLicense = (overrides: Record<string, unknown> = {}) => ({
		id: licenseId,
		softwareId,
		licenseKey: 'KEY-1',
		contractCode: 'CTR-1',
		totalSeats: 2,
		purchaseDate: '2026-01-01',
		expirationDate: '2028-01-01',
		status: SoftwareLicenseStatusEnum.ACTIVE,
		notes: null,
		version: 0,
		...overrides
	})

	afterEach(() => {
		jest.restoreAllMocks()
	})

	it('SoftwareCreator should validate unique name and OS families before saving', async () => {
		const softwareRepository = {
			findByName: jest.fn().mockResolvedValue(null),
			save: jest.fn().mockResolvedValue(undefined)
		} as unknown as jest.Mocked<SoftwareRepository>
		const operatingSystemFamilyRepository = {
			findByIds: jest.fn().mockResolvedValue([{ id: 'windows-11', name: 'Windows 11' }])
		} as unknown as jest.Mocked<OperatingSystemFamilyRepository>
		const eventBus = { publish: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<EventBus>

		const creator = new SoftwareCreator({ softwareRepository, operatingSystemFamilyRepository, eventBus })
		await creator.run({
			name: '7-Zip',
			publisher: 'Igor Pavlov',
			softwareType: SoftwareTypeEnum.UTILITY,
			licenseModel: SoftwareLicenseModelEnum.OPEN_SOURCE,
			approvalStatus: SoftwareApprovalStatusEnum.APPROVED,
			officialUrl: 'https://7-zip.org',
			description: null,
			isActive: true,
			compatibleOsFamilies: ['windows-11']
		})

		expect(softwareRepository.save).toHaveBeenCalledTimes(1)
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
	})

	it('SoftwareRemover should prevent deleting software with active licenses or assignments', async () => {
		const softwareRepository = {
			findById: jest.fn().mockResolvedValue(buildStoredSoftware()),
			hasActiveReferences: jest.fn().mockResolvedValue(true),
			remove: jest.fn()
		} as unknown as jest.Mocked<SoftwareRepository>
		const eventBus = { publish: jest.fn() } as unknown as jest.Mocked<EventBus>

		const remover = new SoftwareRemover({ softwareRepository, eventBus })
		await expect(remover.run({ id: softwareId })).rejects.toMatchObject({ statusCode: 409 })
		expect(softwareRepository.remove).not.toHaveBeenCalled()
	})

	it('SoftwareLicenseUpdater should prevent lowering totalSeats below active assignment count', async () => {
		const softwareLicenseRepository = {
			findById: jest.fn().mockResolvedValue(buildStoredLicense({ totalSeats: 10 })),
			countActiveAssignments: jest.fn().mockResolvedValue(6),
			save: jest.fn()
		} as unknown as jest.Mocked<SoftwareLicenseRepository>
		const eventBus = { publish: jest.fn() } as unknown as jest.Mocked<EventBus>

		const updater = new SoftwareLicenseUpdater({ softwareLicenseRepository, eventBus })
		await expect(updater.run({ id: licenseId, params: { totalSeats: 4 } })).rejects.toThrow(InvalidArgumentError)
		expect(softwareLicenseRepository.save).not.toHaveBeenCalled()
	})

	it('SoftwareAssigner should lock license inside transaction, reject over-quota, and allow valid assignment', async () => {
		const fakeTx = { LOCK: { UPDATE: 'UPDATE' } }
		jest.spyOn(sequelize, 'transaction').mockImplementation((async (fn: (tx: unknown) => Promise<unknown>) =>
			fn(fakeTx)) as never)

		const softwareRepository = {
			findById: jest.fn().mockResolvedValue(buildStoredSoftware())
		} as unknown as jest.Mocked<SoftwareRepository>
		const softwareLicenseRepository = {
			findById: jest.fn().mockResolvedValue(buildStoredLicense({ totalSeats: 2 })),
			countActiveAssignments: jest.fn().mockResolvedValue(2)
		} as unknown as jest.Mocked<SoftwareLicenseRepository>
		const softwareAssignmentRepository = {
			findActiveDuplicate: jest.fn().mockResolvedValue(null),
			save: jest.fn().mockResolvedValue(undefined)
		} as unknown as jest.Mocked<SoftwareAssignmentRepository>
		const deviceRepository = {
			findById: jest.fn().mockResolvedValue({ id: deviceId, statusId: StatusOptions.INUSE })
		} as unknown as jest.Mocked<DeviceRepository>
		const employeeRepository = {
			findById: jest.fn().mockResolvedValue({ id: employeeId, isStillWorking: true })
		} as unknown as jest.Mocked<EmployeeRepository>
		const eventBus = { publish: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<EventBus>

		const assigner = new SoftwareAssigner({
			softwareRepository,
			softwareLicenseRepository,
			softwareAssignmentRepository,
			deviceRepository,
			employeeRepository,
			eventBus
		})

		const user = { sub: userId, roleId: '1' } as JwtPayloadUser

		// Quota full (2/2) -> rejects
		await expect(
			assigner.run({
				params: {
					softwareId,
					softwareLicenseId: licenseId,
					deviceId,
					employeeId: null,
					installedVersion: '2026',
					notes: null
				},
				user
			})
		).rejects.toThrow(InvalidArgumentError)
		expect(softwareAssignmentRepository.save).not.toHaveBeenCalled()

		// Free seat (1/2) -> saves inside transaction & publishes event
		softwareLicenseRepository.countActiveAssignments.mockResolvedValueOnce(1)
		await assigner.run({
			params: {
				softwareId,
				softwareLicenseId: licenseId,
				deviceId,
				employeeId: null,
				installedVersion: '2026',
				notes: null
			},
			user
		})

		expect(softwareLicenseRepository.findById).toHaveBeenCalledWith(licenseId, fakeTx)
		expect(softwareAssignmentRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ softwareId, softwareLicenseId: licenseId, deviceId, assignedByUserId: userId }),
			fakeTx
		)
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
	})

	it('SoftwareUpdater and SoftwareLicenseUpdater should reject stale optimistic concurrency version', async () => {
		const softwareRepository = {
			findById: jest.fn().mockResolvedValue(buildStoredSoftware({ version: 2 })),
			findByName: jest.fn().mockResolvedValue(null),
			save: jest.fn()
		} as unknown as jest.Mocked<SoftwareRepository>
		const operatingSystemFamilyRepository = {
			findByIds: jest.fn().mockResolvedValue([])
		} as unknown as jest.Mocked<OperatingSystemFamilyRepository>
		const eventBus = { publish: jest.fn() } as unknown as jest.Mocked<EventBus>

		const swUpdater = new SoftwareUpdater({ softwareRepository, operatingSystemFamilyRepository, eventBus })
		await expect(swUpdater.run({ id: softwareId, params: { name: 'Stale', version: 1 } })).rejects.toThrow(
			OptimisticConcurrencyError
		)
		expect(softwareRepository.save).not.toHaveBeenCalled()

		const softwareLicenseRepository = {
			findById: jest.fn().mockResolvedValue(buildStoredLicense({ version: 3 })),
			countActiveAssignments: jest.fn().mockResolvedValue(0),
			save: jest.fn()
		} as unknown as jest.Mocked<SoftwareLicenseRepository>

		const licUpdater = new SoftwareLicenseUpdater({ softwareLicenseRepository, eventBus })
		await expect(licUpdater.run({ id: licenseId, params: { notes: 'Stale', version: 2 } })).rejects.toThrow(
			OptimisticConcurrencyError
		)
		expect(softwareLicenseRepository.save).not.toHaveBeenCalled()
	})
})

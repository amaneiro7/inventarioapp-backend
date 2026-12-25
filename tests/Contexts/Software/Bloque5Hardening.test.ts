import { randomUUID } from 'node:crypto'
import { sequelize } from '../../../src/Contexts/Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { SequelizeSoftwareRepository } from '../../../src/Contexts/Software/Software/infrastructure/sequelize/SequelizeSoftwareRepository'
import { SoftwareModel } from '../../../src/Contexts/Software/Software/infrastructure/sequelize/SoftwareSchema'
import { SoftwareRemover } from '../../../src/Contexts/Software/Software/application/SoftwareRemover'
import { SoftwareLicenseRemover } from '../../../src/Contexts/Software/SoftwareLicense/application/SoftwareLicenseRemover'
import { SoftwareUnassigner } from '../../../src/Contexts/Software/SoftwareAssignment/application/SoftwareUnassigner'
import { SoftwareProfileApplier } from '../../../src/Contexts/Software/SoftwareProfile/application/SoftwareProfileApplier'
import {
	SoftwareApprovalStatusEnum,
	SoftwareLicenseModelEnum,
	SoftwareTypeEnum
} from '../../../src/Contexts/Software/Software/domain/entity/Software.dto'
import { SoftwareLicenseStatusEnum } from '../../../src/Contexts/Software/SoftwareLicense/domain/entity/SoftwareLicense.dto'
import { SoftwareAssignmentStatusEnum } from '../../../src/Contexts/Software/SoftwareAssignment/domain/entity/SoftwareAssignment.dto'
import { ManualUpdater } from '../../../src/Contexts/KnowledgeBase/Manual/application/ManualUpdater'
import { ManualRemover } from '../../../src/Contexts/KnowledgeBase/Manual/application/ManualRemover'
import {
	ManualFormatEnum,
	ManualStatusEnum,
	ManualTypeEnum
} from '../../../src/Contexts/KnowledgeBase/Manual/domain/entity/Manual.dto'
import { KnownErrorUpdater } from '../../../src/Contexts/KnowledgeBase/KnownError/application/KnownErrorUpdater'
import {
	KnownErrorSeverityEnum,
	KnownErrorStatusEnum
} from '../../../src/Contexts/KnowledgeBase/KnownError/domain/entity/KnownError.dto'
import { TodoUpdater } from '../../../src/Contexts/Todo/application/TodoUpdater'
import { TaskVisibilityEnum } from '../../../src/Contexts/Todo/domain/valueObject/TaskVisibility'
import { TaskStatusEnum } from '../../../src/Contexts/Todo/domain/valueObject/TaskStatus'
import { TaskPriorityEnum } from '../../../src/Contexts/Todo/domain/valueObject/TaskPriority'
import { UserStatusEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserStatus'
import { StatusOptions } from '../../../src/Contexts/Device/Status/domain/StatusOptions'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import type { EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'
import type { CacheService } from '../../../src/Contexts/Shared/domain/CacheService'
import type { JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'

jest.mock('read-excel-file/node', () => ({
	readSheet: jest.fn()
}))

describe('Bloque 5 Hardening (Software, KnowledgeBase, Todo #1-#6)', () => {
	const user: JwtPayloadUser = {
		sub: randomUUID(),
		employeeId: randomUUID(),
		passwordChangeAt: new Date(),
		passwordNeverExpires: true,
		roleId: '1',
		cargoId: randomUUID(),
		unidadId: randomUUID(),
		iat: 0,
		iss: 'SoporteTecnicoBNC'
	}

	const createEventBus = (): jest.Mocked<EventBus> =>
		({
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		}) as unknown as jest.Mocked<EventBus>

	afterEach(() => {
		jest.restoreAllMocks()
		jest.clearAllMocks()
	})

	describe('#1 SequelizeSoftwareRepository references and oldName cache invalidation', () => {
		it('checks SoftwareProfileItem in hasActiveReferences and passes oldName on rename', async () => {
			const originalModels = sequelize.models
			Object.defineProperty(sequelize, 'models', {
				value: {
					...originalModels,
					SoftwareLicense: { count: jest.fn().mockResolvedValue(0) },
					SoftwareAssignment: { count: jest.fn().mockResolvedValue(0) },
					SoftwareProfileItem: { count: jest.fn().mockResolvedValue(2) }
				},
				configurable: true
			})

			const removeCachedData = jest.fn().mockResolvedValue(undefined)
			const repo = new SequelizeSoftwareRepository({
				cache: { removeCachedData } as unknown as CacheService
			})

			try {
				await expect(repo.hasActiveReferences(randomUUID())).resolves.toBe(true)

				const fakeTx = { commit: jest.fn(), rollback: jest.fn() }
				jest.spyOn(sequelize, 'transaction').mockResolvedValue(fakeTx as never)
				const softwareId = randomUUID()
				jest.spyOn(SoftwareModel, 'findByPk').mockResolvedValue({
					id: softwareId,
					name: 'Old Name',
					version: 1,
					setCompatibleOsFamilies: jest.fn()
				} as never)
				jest.spyOn(SoftwareModel, 'update').mockResolvedValue([1] as never)

				await repo.save({
					id: softwareId,
					name: 'New Name',
					publisher: 'Pub',
					softwareType: SoftwareTypeEnum.UTILITY,
					licenseModel: SoftwareLicenseModelEnum.FREE,
					approvalStatus: SoftwareApprovalStatusEnum.APPROVED,
					officialUrl: null,
					description: null,
					isActive: true,
					compatibleOsFamilies: [],
					version: 1
				})

				expect(removeCachedData).toHaveBeenCalledWith({ cacheKey: 'software:name:Old Name' })
				expect(removeCachedData).toHaveBeenCalledWith({ cacheKey: 'software:name:New Name' })
			} finally {
				Object.defineProperty(sequelize, 'models', { value: originalModels, configurable: true })
			}
		})
	})

	describe('#2 TodoUpdater self-parent/private guard and TodoBulkCreator Excel cache + ACTIVE user check', () => {
		const currentUser = {
			userId: randomUUID(),
			employeeId: randomUUID(),
			unidadId: randomUUID(),
			allowedUnidadIds: [] as string[],
			isAdmin: true,
			canCreateTeam: true,
			canAssign: true,
			canCreateBulk: true,
			canManageCrossUnit: true,
			allowedCategoryIds: null
		}

		it('rejects self-referencing parentId and PRIVATE parent belonging to another user', async () => {
			const todoId = randomUUID()
			const otherParentId = randomUUID()
			const todoRepository = {
				findById: jest
					.fn()
					.mockResolvedValueOnce({
						id: todoId,
						title: 'Tarea',
						description: '',
						parentId: null,
						batchId: null,
						status: TaskStatusEnum.PENDING,
						visibility: TaskVisibilityEnum.TEAM,
						priority: TaskPriorityEnum.MEDIUM,
						dueDate: null,
						unidadId: currentUser.unidadId,
						createdBy: currentUser.userId,
						assignedTo: null,
						deviceId: null,
						locationId: null,
						employeeId: null,
						isEncrypted: false,
						version: 0
					})
					.mockResolvedValueOnce({
						id: todoId,
						title: 'Tarea',
						description: '',
						parentId: null,
						batchId: null,
						status: TaskStatusEnum.PENDING,
						visibility: TaskVisibilityEnum.TEAM,
						priority: TaskPriorityEnum.MEDIUM,
						dueDate: null,
						unidadId: currentUser.unidadId,
						createdBy: currentUser.userId,
						assignedTo: null,
						deviceId: null,
						locationId: null,
						employeeId: null,
						isEncrypted: false,
						version: 0
					})
					.mockResolvedValueOnce({
						id: otherParentId,
						title: 'Privada',
						visibility: TaskVisibilityEnum.PRIVATE,
						createdBy: randomUUID()
					})
			}
			const updater = new TodoUpdater({
				todoRepository: todoRepository as never,
				userRepository: {} as never,
				eventBus: createEventBus()
			})

			await expect(updater.run({ id: todoId, params: { parentId: todoId }, currentUser })).rejects.toThrow(
				InvalidArgumentError
			)
			await expect(updater.run({ id: todoId, params: { parentId: otherParentId }, currentUser })).rejects.toThrow(
				ForbiddenError
			)
		})

		it('TodoBulkCreator.runFromExcel caches repeated assignees and rejects SUSPENDED users', async () => {
			const unidadId = currentUser.unidadId
			const activeEmpId = randomUUID()
			const activeUserId = randomUUID()
			const suspendedEmpId = randomUUID()
			const suspendedUserId = randomUUID()

			const employeeRepository = {
				findByUserName: jest.fn(async (u: string) => {
					if (u === 'jperez') return { id: activeEmpId, unidadId }
					if (u === 'bloq') return { id: suspendedEmpId, unidadId }
					return null
				}),
				findByEmail: jest.fn()
			}
			const userRepository = {
				searchByEmployeeId: jest.fn(async (empId: string) => {
					if (empId === activeEmpId) return { id: activeUserId, status: UserStatusEnum.ACTIVE }
					if (empId === suspendedEmpId) return { id: suspendedUserId, status: UserStatusEnum.SUSPENDED }
					return null
				})
			}
			jest.spyOn(sequelize, 'transaction').mockImplementation((async (fn: (tx: unknown) => Promise<unknown>) =>
				fn({})) as never)

			// eslint-disable-next-line @typescript-eslint/no-require-imports
			const readExcelNode = require('read-excel-file/node') as { readSheet: jest.Mock }
			// eslint-disable-next-line @typescript-eslint/no-require-imports
			const { TodoBulkCreator } =
				require('../../../src/Contexts/Todo/application/TodoBulkCreator') as typeof import('../../../src/Contexts/Todo/application/TodoBulkCreator')

			const bulkCreator = new TodoBulkCreator({
				todoRepository: {
					saveBatch: jest.fn(),
					saveMany: jest.fn(),
					addChecklistItemsBulk: jest.fn()
				} as never,
				deviceRepository: {} as never,
				userRepository: userRepository as never,
				employeeRepository: employeeRepository as never,
				unidadRepository: { findById: jest.fn().mockResolvedValue({ id: unidadId }) } as never,
				eventBus: createEventBus()
			})

			// Case 1: Repeated active assignee hits DB only once
			;(readExcelNode.readSheet as jest.Mock).mockResolvedValueOnce([
				['titulo', 'responsable'],
				['Tarea 1', 'jperez'],
				['Tarea 2', 'jperez']
			])
			const result = await bulkCreator.runFromExcel({
				params: { fileBuffer: Buffer.from('x'), batchName: 'Lote A', defaultUnidadId: unidadId },
				currentUser
			})
			expect(result.createdCount).toBe(2)
			expect(employeeRepository.findByUserName).toHaveBeenCalledTimes(1)
			expect(userRepository.searchByEmployeeId).toHaveBeenCalledTimes(1)

			// Case 2: Suspended assignee rejected
			;(readExcelNode.readSheet as jest.Mock).mockResolvedValueOnce([
				['titulo', 'responsable'],
				['Tarea Bloqueada', 'bloq']
			])
			await expect(
				bulkCreator.runFromExcel({
					params: { fileBuffer: Buffer.from('x'), batchName: 'Lote B', defaultUnidadId: unidadId },
					currentUser
				})
			).rejects.toThrow(InvalidArgumentError)
		})
	})

	describe('#3 SoftwareProfileApplier rejects DESINCORPORADO and attaches userId', () => {
		it('rejects DESINCORPORADO device before calling assigner and attaches userId when applying', async () => {
			const deviceId = randomUUID()
			const profileId = randomUUID()
			const swId = randomUUID()
			const assigner = { run: jest.fn().mockResolvedValue(undefined) }
			const eventBus = createEventBus()
			const deviceRepository = {
				findById: jest.fn().mockResolvedValueOnce({
					id: deviceId,
					categoryId: '1',
					statusId: StatusOptions.DESINCORPORADO,
					employeeId: null
				})
			}
			const applier = new SoftwareProfileApplier({
				softwareProfileRepository: {
					findApplicableForDevice: jest.fn().mockResolvedValue([
						{
							id: profileId,
							name: 'Base',
							isActive: true,
							isBaseDefault: true,
							items: [{ softwareId: swId, isRequired: true, defaultLicenseId: null }]
						}
					])
				} as never,
				deviceRepository: deviceRepository as never,
				employeeRepository: { findById: jest.fn() } as never,
				softwareAssignmentRepository: { findActiveDuplicate: jest.fn().mockResolvedValue(null) } as never,
				softwareAssigner: assigner as never,
				eventBus
			})

			await expect(applier.run({ deviceId, user })).rejects.toThrow(InvalidArgumentError)
			expect(assigner.run).not.toHaveBeenCalled()

			deviceRepository.findById.mockResolvedValueOnce({
				id: deviceId,
				categoryId: '1',
				statusId: StatusOptions.INUSE,
				employeeId: randomUUID()
			})
			await applier.run({ deviceId, user })
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
			expect((eventBus.publish.mock.calls[0][0][0] as unknown as { userId: string }).userId).toBe(user.sub)
		})
	})

	describe('#4 & #5 Manual/KnownError trim, resilient PDF cleanup and userId auditing', () => {
		it('ManualUpdater trims title/slug/version and attaches userId; ManualRemover survives deleteFile error', async () => {
			const id = randomUUID()
			const storedManual = {
				id,
				title: 'Guia VPN',
				slug: 'guia-vpn',
				summary: null,
				manualType: ManualTypeEnum.CONFIGURATION,
				format: ManualFormatEnum.MARKDOWN,
				content: 'Contenido inicial',
				filePath: 'manuals/old.pdf',
				originalFileName: 'old.pdf',
				fileSizeBytes: 10,
				mimeType: 'application/pdf',
				documentVersion: '1.0',
				status: ManualStatusEnum.DRAFT,
				authorUserId: user.sub,
				updatedByUserId: user.sub,
				publishedAt: null,
				version: 0,
				categories: [],
				models: [],
				softwareList: [],
				osFamilies: []
			}
			const manualRepository = {
				findById: jest.fn().mockResolvedValue(storedManual),
				findBySlug: jest.fn().mockResolvedValue(null),
				save: jest.fn().mockResolvedValue(undefined),
				remove: jest.fn().mockResolvedValue(undefined)
			}
			const eventBus = createEventBus()
			const updater = new ManualUpdater({
				manualRepository: manualRepository as never,
				categoryRepository: {} as never,
				modelSeriesRepository: {} as never,
				softwareRepository: {} as never,
				operatingSystemFamilyRepository: {} as never,
				localPdfStorageService: {} as never,
				eventBus
			})

			await updater.run({
				id,
				params: { title: '  Guia VPN v2  ', slug: '  GUIA-VPN-V2  ', documentVersion: '  2.0  ' },
				updatedByUserId: user.sub
			})

			expect(manualRepository.findBySlug).toHaveBeenCalledWith('guia-vpn-v2')
			expect(manualRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({ title: 'Guia VPN v2', slug: 'guia-vpn-v2', documentVersion: '2.0' })
			)
			expect((eventBus.publish.mock.calls[0][0][0] as unknown as { userId: string }).userId).toBe(user.sub)

			eventBus.publish.mockClear()
			const remover = new ManualRemover({
				manualRepository: manualRepository as never,
				localPdfStorageService: {
					deleteFile: jest.fn().mockRejectedValue(new Error('ENOENT'))
				} as never,
				eventBus
			})
			await remover.run({ id, user })
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
			expect((eventBus.publish.mock.calls[0][0][0] as unknown as { userId: string }).userId).toBe(user.sub)
		})

		it('KnownErrorUpdater trims fields and attaches userId', async () => {
			const id = randomUUID()
			const knownErrorRepository = {
				findById: jest.fn().mockResolvedValue({
					id,
					code: 'ERR-001',
					technicalCode: null,
					title: 'Error inicial',
					symptoms: 'Síntoma inicial',
					rootCause: null,
					resolutionSteps: 'Paso inicial',
					workaround: null,
					severity: KnownErrorSeverityEnum.LOW,
					status: KnownErrorStatusEnum.ACTIVE,
					occurrenceCount: 1,
					reportedByUserId: user.sub,
					verifiedByUserId: null,
					version: 0,
					categories: [],
					models: [],
					softwareList: [],
					osFamilies: []
				}),
				findByCode: jest.fn().mockResolvedValue(null),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const eventBus = createEventBus()
			const updater = new KnownErrorUpdater({
				knownErrorRepository: knownErrorRepository as never,
				categoryRepository: {} as never,
				modelSeriesRepository: {} as never,
				softwareRepository: {} as never,
				operatingSystemFamilyRepository: {} as never,
				eventBus
			})

			await updater.run({
				id,
				params: { code: '  err-002  ', title: '  Nuevo titulo  ', symptoms: '  Sintoma  ' },
				user
			})

			expect(knownErrorRepository.findByCode).toHaveBeenCalledWith('ERR-002')
			expect(knownErrorRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({ code: 'ERR-002', title: 'Nuevo titulo', symptoms: 'Sintoma' })
			)
			expect((eventBus.publish.mock.calls[0][0][0] as unknown as { userId: string }).userId).toBe(user.sub)
		})
	})

	describe('#6 409 Conflict and userId in SoftwareRemover, SoftwareLicenseRemover and SoftwareUnassigner', () => {
		it('returns 409 when referenced and attaches userId on delete/unassign', async () => {
			const swId = randomUUID()
			const licId = randomUUID()
			const assignId = randomUUID()
			const eventBus = createEventBus()

			const swRepo = {
				findById: jest.fn().mockResolvedValue({
					id: swId,
					name: '7-Zip',
					publisher: 'Igor',
					softwareType: SoftwareTypeEnum.UTILITY,
					licenseModel: SoftwareLicenseModelEnum.OPEN_SOURCE,
					approvalStatus: SoftwareApprovalStatusEnum.APPROVED,
					officialUrl: null,
					description: null,
					isActive: true,
					version: 0,
					compatibleOsFamilies: []
				}),
				hasActiveReferences: jest.fn().mockResolvedValueOnce(true),
				remove: jest.fn().mockResolvedValue(undefined)
			}
			const swRemover = new SoftwareRemover({ softwareRepository: swRepo as never, eventBus })
			await expect(swRemover.run({ id: swId, user })).rejects.toMatchObject({ statusCode: 409 })

			swRepo.hasActiveReferences.mockResolvedValueOnce(false)
			await swRemover.run({ id: swId, user })
			expect((eventBus.publish.mock.calls[0][0][0] as unknown as { userId: string }).userId).toBe(user.sub)

			eventBus.publish.mockClear()
			const licRepo = {
				findById: jest.fn().mockResolvedValue({
					id: licId,
					softwareId: swId,
					licenseKey: 'K1',
					contractCode: 'C1',
					totalSeats: 5,
					purchaseDate: '2026-01-01',
					expirationDate: '2027-01-01',
					status: SoftwareLicenseStatusEnum.ACTIVE,
					notes: null,
					version: 0
				}),
				countActiveAssignments: jest.fn().mockResolvedValueOnce(1),
				remove: jest.fn().mockResolvedValue(undefined)
			}
			const licRemover = new SoftwareLicenseRemover({ softwareLicenseRepository: licRepo as never, eventBus })
			await expect(licRemover.run({ id: licId, user })).rejects.toMatchObject({ statusCode: 409 })

			licRepo.countActiveAssignments.mockResolvedValueOnce(0)
			await licRemover.run({ id: licId, user })
			expect((eventBus.publish.mock.calls[0][0][0] as unknown as { userId: string }).userId).toBe(user.sub)

			eventBus.publish.mockClear()
			const assignRepo = {
				findById: jest.fn().mockResolvedValue({
					id: assignId,
					softwareId: swId,
					softwareLicenseId: null,
					deviceId: randomUUID(),
					employeeId: null,
					installedVersion: '1.0',
					status: SoftwareAssignmentStatusEnum.ACTIVE,
					assignedByUserId: user.sub,
					notes: null,
					assignedAt: new Date(),
					uninstalledAt: null
				}),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const unassigner = new SoftwareUnassigner({
				softwareAssignmentRepository: assignRepo as never,
				eventBus
			})
			await unassigner.run({ id: assignId, status: SoftwareAssignmentStatusEnum.REVOKED, user })
			expect((eventBus.publish.mock.calls[0][0][0] as unknown as { userId: string }).userId).toBe(user.sub)
		})
	})
})

import { randomUUID } from 'node:crypto'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { type CategoryRepository } from '../../../src/Contexts/Category/Category/domain/repository/CategoryRepository'
import { type OperatingSystemFamilyRepository } from '../../../src/Contexts/Features/OperatingSystem/OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'
import { KnownErrorCreator } from '../../../src/Contexts/KnowledgeBase/KnownError/application/KnownErrorCreator'
import { KnownErrorUpdater } from '../../../src/Contexts/KnowledgeBase/KnownError/application/KnownErrorUpdater'
import { KnownErrorVerifier } from '../../../src/Contexts/KnowledgeBase/KnownError/application/KnownErrorVerifier'
import {
	KnownErrorSeverityEnum,
	KnownErrorStatusEnum
} from '../../../src/Contexts/KnowledgeBase/KnownError/domain/entity/KnownError.dto'
import { KnownErrorAlreadyExistError } from '../../../src/Contexts/KnowledgeBase/KnownError/domain/errors/KnownErrorErrors'
import { type KnownErrorRepository } from '../../../src/Contexts/KnowledgeBase/KnownError/domain/repository/KnownErrorRepository'
import { ManualCreator } from '../../../src/Contexts/KnowledgeBase/Manual/application/ManualCreator'
import { ManualDownloader } from '../../../src/Contexts/KnowledgeBase/Manual/application/ManualDownloader'
import { ManualPublisher } from '../../../src/Contexts/KnowledgeBase/Manual/application/ManualPublisher'
import { ManualRemover } from '../../../src/Contexts/KnowledgeBase/Manual/application/ManualRemover'
import { ManualUpdater } from '../../../src/Contexts/KnowledgeBase/Manual/application/ManualUpdater'
import {
	ManualFormatEnum,
	ManualStatusEnum,
	ManualTypeEnum
} from '../../../src/Contexts/KnowledgeBase/Manual/domain/entity/Manual.dto'
import {
	ManualAlreadyExistError,
	ManualFileNotFoundError
} from '../../../src/Contexts/KnowledgeBase/Manual/domain/errors/ManualErrors'
import { type ManualRepository } from '../../../src/Contexts/KnowledgeBase/Manual/domain/repository/ManualRepository'
import { type ModelSeriesRepository } from '../../../src/Contexts/ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'
import { OptimisticConcurrencyError } from '../../../src/Contexts/Shared/domain/errors/OptimisticConcurrencyError'
import { LocalPdfStorageService } from '../../../src/Contexts/Shared/infrastructure/storage/LocalPdfStorageService'
import { type SoftwareRepository } from '../../../src/Contexts/Software/Software/domain/repository/SoftwareRepository'
import { parseManualMultipartBody } from '../../../src/apps/routes/knowledge-base/knowledge-base.validator'

describe('KnowledgeBase Application Use Cases', () => {
	const userId = randomUUID()
	const modelId = randomUUID()
	const softwareId = randomUUID()

	const makeRelationRepos = () => {
		const categoryRepository = {
			findByIds: jest.fn(async (ids: string[]) => ids.map(id => ({ id, name: id })))
		} as unknown as jest.Mocked<CategoryRepository>
		const modelSeriesRepository = {
			findByIds: jest.fn(async (ids: string[]) => ids.map(id => ({ id, name: id })))
		} as unknown as jest.Mocked<ModelSeriesRepository>
		const softwareRepository = {
			findByIds: jest.fn(async (ids: string[]) => ids.map(id => ({ id, name: id })))
		} as unknown as jest.Mocked<SoftwareRepository>
		const operatingSystemFamilyRepository = {
			findByIds: jest.fn(async (ids: string[]) => ids.map(id => ({ id, name: id })))
		} as unknown as jest.Mocked<OperatingSystemFamilyRepository>

		return {
			categoryRepository,
			modelSeriesRepository,
			softwareRepository,
			operatingSystemFamilyRepository
		}
	}

	const makeStorageMock = () =>
		({
			saveManualPdf: jest.fn(async ({ originalName }: { buffer: Buffer; originalName: string }) => ({
				filePath: `manuals/2026/12/${originalName}`,
				originalFileName: originalName,
				fileSizeBytes: 128,
				mimeType: 'application/pdf'
			})),
			resolveSafePath: jest.fn((relativePath: string) => path.resolve('/uploads', relativePath)),
			deleteFile: jest.fn().mockResolvedValue(undefined)
		}) as unknown as jest.Mocked<LocalPdfStorageService>

	const makeEventBus = () =>
		({
			publish: jest.fn().mockResolvedValue(undefined)
		}) as unknown as jest.Mocked<EventBus>

	it('ManualCreator saves PDF, creates manual, and cleans up PDF if repository save fails', async () => {
		const manualRepository = {
			findBySlug: jest.fn().mockResolvedValue(null),
			save: jest.fn().mockRejectedValueOnce(new Error('DB failure'))
		} as unknown as jest.Mocked<ManualRepository>
		const storage = makeStorageMock()
		const eventBus = makeEventBus()

		const creator = new ManualCreator({
			manualRepository,
			...makeRelationRepos(),
			localPdfStorageService: storage,
			eventBus
		})

		await expect(
			creator.run({
				params: {
					title: 'Manual PDF Prueba',
					summary: null,
					manualType: ManualTypeEnum.INSTALLATION,
					format: ManualFormatEnum.PDF,
					content: null,
					filePath: null,
					originalFileName: null,
					fileSizeBytes: null,
					mimeType: null,
					documentVersion: '1.0',
					status: ManualStatusEnum.PUBLISHED,
					authorUserId: userId,
					updatedByUserId: null,
					categoryIds: ['printers'],
					modelIds: [modelId],
					softwareIds: [softwareId],
					operatingSystemFamilyIds: ['windows-11']
				},
				file: { buffer: Buffer.from('%PDF-1.4\ntest'), originalname: 'guia.pdf' }
			})
		).rejects.toThrow('DB failure')

		expect(storage.saveManualPdf).toHaveBeenCalledTimes(1)
		expect(storage.deleteFile).toHaveBeenCalledWith('manuals/2026/12/guia.pdf')
		expect(eventBus.publish).not.toHaveBeenCalled()
	})

	it('ManualCreator throws ManualAlreadyExistError on duplicate slug before writing PDF', async () => {
		const manualRepository = {
			findBySlug: jest.fn().mockResolvedValue({ id: randomUUID(), slug: 'duplicado' }),
			save: jest.fn()
		} as unknown as jest.Mocked<ManualRepository>
		const storage = makeStorageMock()

		const creator = new ManualCreator({
			manualRepository,
			...makeRelationRepos(),
			localPdfStorageService: storage,
			eventBus: makeEventBus()
		})

		await expect(
			creator.run({
				params: {
					title: 'Duplicado',
					summary: null,
					manualType: ManualTypeEnum.USER_GUIDE,
					format: ManualFormatEnum.MARKDOWN,
					content: '# Hola',
					filePath: null,
					originalFileName: null,
					fileSizeBytes: null,
					mimeType: null,
					documentVersion: '1.0',
					status: ManualStatusEnum.DRAFT,
					authorUserId: userId,
					updatedByUserId: null
				}
			})
		).rejects.toThrow(ManualAlreadyExistError)

		expect(storage.saveManualPdf).not.toHaveBeenCalled()
		expect(manualRepository.save).not.toHaveBeenCalled()
	})

	it('ManualUpdater replaces old PDF cleanly after saving new PDF and allows publishing', async () => {
		const manualId = randomUUID()
		const manualRepository = {
			findById: jest.fn().mockResolvedValue({
				id: manualId,
				title: 'Manual Original',
				slug: 'manual-original',
				summary: null,
				manualType: ManualTypeEnum.CONFIGURATION,
				format: ManualFormatEnum.PDF,
				content: null,
				filePath: 'manuals/2026/12/old.pdf',
				originalFileName: 'old.pdf',
				fileSizeBytes: 100,
				mimeType: 'application/pdf',
				documentVersion: '1.0',
				status: ManualStatusEnum.DRAFT,
				authorUserId: userId,
				updatedByUserId: null,
				publishedAt: null,
				version: 0,
				categories: [],
				models: [],
				softwares: [],
				operatingSystemFamilies: []
			}),
			findBySlug: jest.fn().mockResolvedValue(null),
			save: jest.fn().mockResolvedValue(undefined)
		} as unknown as jest.Mocked<ManualRepository>
		const storage = makeStorageMock()
		const eventBus = makeEventBus()

		const updater = new ManualUpdater({
			manualRepository,
			...makeRelationRepos(),
			localPdfStorageService: storage,
			eventBus
		})

		await updater.run({
			id: manualId,
			updatedByUserId: userId,
			params: {
				status: ManualStatusEnum.PUBLISHED
			},
			file: { buffer: Buffer.from('%PDF-1.4\nnew'), originalname: 'new.pdf' }
		})

		expect(manualRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({
				id: manualId,
				filePath: 'manuals/2026/12/new.pdf',
				status: ManualStatusEnum.PUBLISHED
			})
		)
		expect(storage.deleteFile).toHaveBeenCalledWith('manuals/2026/12/old.pdf')
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
	})

	it('ManualDownloader resolves existing file path and ManualRemover removes DB record + file', async () => {
		const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kb-dl-'))
		try {
			const storage = new LocalPdfStorageService(tmpDir)
			const saved = await storage.saveManualPdf({
				buffer: Buffer.from('%PDF-1.4\ndownload-test'),
				originalName: 'manual-red.pdf'
			})
			const manualId = randomUUID()
			const manualRepository = {
				findById: jest.fn().mockResolvedValue({
					id: manualId,
					title: 'Manual de Red',
					slug: 'manual-de-red',
					summary: null,
					manualType: ManualTypeEnum.POLICY,
					format: ManualFormatEnum.PDF,
					content: null,
					filePath: saved.filePath,
					originalFileName: saved.originalFileName,
					fileSizeBytes: saved.fileSizeBytes,
					mimeType: saved.mimeType,
					documentVersion: '1.0',
					status: ManualStatusEnum.PUBLISHED,
					authorUserId: userId,
					updatedByUserId: null,
					publishedAt: new Date(),
					version: 1
				}),
				remove: jest.fn().mockResolvedValue(undefined),
				save: jest.fn().mockResolvedValue(undefined)
			} as unknown as jest.Mocked<ManualRepository>

			const downloader = new ManualDownloader({
				manualRepository,
				localPdfStorageService: storage
			})
			const downloadResult = await downloader.run({ id: manualId })
			expect(downloadResult.originalFileName).toBe('manual-red.pdf')
			expect(downloadResult.mimeType).toBe('application/pdf')

			const publisher = new ManualPublisher({ manualRepository, eventBus: makeEventBus() })
			await publisher.run({ id: manualId, status: ManualStatusEnum.ARCHIVED, updatedByUserId: userId })
			expect(manualRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({ status: ManualStatusEnum.ARCHIVED })
			)

			const remover = new ManualRemover({
				manualRepository,
				localPdfStorageService: storage,
				eventBus: makeEventBus()
			})
			await remover.run({ id: manualId })
			expect(manualRepository.remove).toHaveBeenCalledWith(manualId)

			await expect(downloader.run({ id: manualId })).rejects.toThrow(ManualFileNotFoundError)
		} finally {
			await fs.rm(tmpDir, { recursive: true, force: true })
		}
	})

	it('KnownErrorCreator, KnownErrorUpdater, and KnownErrorVerifier enforce uniqueness and verify lifecycle', async () => {
		const errorId = randomUUID()
		const verifierId = randomUUID()
		const knownErrorRepository = {
			findByCode: jest.fn().mockResolvedValue(null),
			findById: jest.fn().mockResolvedValue({
				id: errorId,
				code: 'KE-100',
				technicalCode: null,
				title: 'Error de red',
				symptoms: 'Sin enlace en interfaz Ethernet',
				rootCause: null,
				resolutionSteps: 'Reemplazar cable patch cat6',
				workaround: null,
				severity: KnownErrorSeverityEnum.MEDIUM,
				status: KnownErrorStatusEnum.DRAFT,
				occurrenceCount: 2,
				reportedByUserId: userId,
				verifiedByUserId: null,
				version: 0,
				categories: [],
				models: [],
				softwares: [],
				operatingSystemFamilies: []
			}),
			save: jest.fn().mockResolvedValue(undefined)
		} as unknown as jest.Mocked<KnownErrorRepository>
		const eventBus = makeEventBus()
		const relationRepos = makeRelationRepos()

		const creator = new KnownErrorCreator({
			knownErrorRepository,
			...relationRepos,
			eventBus
		})
		await creator.run({
			code: 'ke-100',
			technicalCode: null,
			title: 'Error de red',
			symptoms: 'Sin enlace en interfaz Ethernet',
			rootCause: null,
			resolutionSteps: 'Reemplazar cable patch cat6',
			workaround: null,
			severity: KnownErrorSeverityEnum.MEDIUM,
			status: KnownErrorStatusEnum.DRAFT,
			reportedByUserId: userId,
			verifiedByUserId: null,
			categoryIds: ['network']
		})
		expect(knownErrorRepository.save).toHaveBeenCalledWith(expect.objectContaining({ code: 'KE-100' }))

		knownErrorRepository.findByCode.mockResolvedValueOnce({ id: randomUUID(), code: 'KE-100' } as never)
		await expect(
			creator.run({
				code: 'KE-100',
				technicalCode: null,
				title: 'Duplicado',
				symptoms: 'Síntoma repetido',
				rootCause: null,
				resolutionSteps: 'Resolución repetida',
				workaround: null,
				severity: KnownErrorSeverityEnum.LOW,
				status: KnownErrorStatusEnum.DRAFT,
				reportedByUserId: userId,
				verifiedByUserId: null
			})
		).rejects.toThrow(KnownErrorAlreadyExistError)

		const updater = new KnownErrorUpdater({
			knownErrorRepository,
			...relationRepos,
			eventBus
		})
		await updater.run({
			id: errorId,
			params: { incrementOccurrence: true }
		})
		expect(knownErrorRepository.save).toHaveBeenLastCalledWith(expect.objectContaining({ occurrenceCount: 3 }))

		const verifier = new KnownErrorVerifier({ knownErrorRepository, eventBus })
		await verifier.run({ id: errorId, verifiedByUserId: verifierId })
		expect(knownErrorRepository.save).toHaveBeenLastCalledWith(
			expect.objectContaining({
				status: KnownErrorStatusEnum.ACTIVE,
				verifiedByUserId: verifierId
			})
		)
	})

	it('parseManualMultipartBody normalizes JSON array strings and removeFile boolean in multipart requests', () => {
		const req = {
			body: {
				categoryIds: '["cat-1","cat-2"]',
				modelIds: modelId,
				softwareIds: '',
				removeFile: 'true'
			}
		} as unknown as Parameters<typeof parseManualMultipartBody>[0]
		const next = jest.fn()

		parseManualMultipartBody(req, {} as Parameters<typeof parseManualMultipartBody>[1], next)

		expect(req.body.categoryIds).toEqual(['cat-1', 'cat-2'])
		expect(req.body.modelIds).toEqual([modelId])
		expect(req.body.softwareIds).toEqual([])
		expect(req.body.removeFile).toBe(true)
		expect(next).toHaveBeenCalledTimes(1)
	})

	it('ManualUpdater and KnownErrorUpdater reject stale optimistic concurrency version', async () => {
		const manualId = randomUUID()
		const errorId = randomUUID()
		const manualRepository = {
			findById: jest.fn().mockResolvedValue({
				id: manualId,
				title: 'Manual',
				slug: 'manual',
				summary: null,
				manualType: ManualTypeEnum.USER_GUIDE,
				format: ManualFormatEnum.MARKDOWN,
				content: '# Hola',
				filePath: null,
				originalFileName: null,
				fileSizeBytes: null,
				mimeType: null,
				documentVersion: '1.0',
				status: ManualStatusEnum.DRAFT,
				authorUserId: userId,
				updatedByUserId: null,
				publishedAt: null,
				version: 4,
				categories: [],
				models: [],
				softwares: [],
				operatingSystemFamilies: []
			}),
			save: jest.fn()
		} as unknown as jest.Mocked<ManualRepository>
		const knownErrorRepository = {
			findById: jest.fn().mockResolvedValue({
				id: errorId,
				code: 'KE-001',
				technicalCode: null,
				title: 'Error',
				symptoms: 'Síntomas',
				rootCause: null,
				resolutionSteps: 'Pasos',
				workaround: null,
				severity: KnownErrorSeverityEnum.LOW,
				status: KnownErrorStatusEnum.DRAFT,
				occurrenceCount: 0,
				reportedByUserId: userId,
				verifiedByUserId: null,
				version: 2,
				categories: [],
				models: [],
				softwares: [],
				operatingSystemFamilies: []
			}),
			save: jest.fn()
		} as unknown as jest.Mocked<KnownErrorRepository>
		const storage = makeStorageMock()
		const eventBus = makeEventBus()

		const manualUpdater = new ManualUpdater({
			manualRepository,
			...makeRelationRepos(),
			localPdfStorageService: storage,
			eventBus
		})
		await expect(
			manualUpdater.run({ id: manualId, params: { title: 'Stale', version: 3 }, updatedByUserId: userId })
		).rejects.toThrow(OptimisticConcurrencyError)
		expect(manualRepository.save).not.toHaveBeenCalled()

		const knownErrorUpdater = new KnownErrorUpdater({
			knownErrorRepository,
			...makeRelationRepos(),
			eventBus
		})
		await expect(knownErrorUpdater.run({ id: errorId, params: { title: 'Stale', version: 1 } })).rejects.toThrow(
			OptimisticConcurrencyError
		)
		expect(knownErrorRepository.save).not.toHaveBeenCalled()
	})
})

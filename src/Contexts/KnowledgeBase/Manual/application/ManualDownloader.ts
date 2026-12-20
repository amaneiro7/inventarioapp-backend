import fs from 'node:fs/promises'
import { type LocalPdfStorageService } from '../../../Shared/infrastructure/storage/LocalPdfStorageService'
import { ManualDoesNotExistError, ManualFileNotFoundError } from '../domain/errors/ManualErrors'
import { type ManualRepository } from '../domain/repository/ManualRepository'
import { ManualId } from '../domain/valueObject/ManualId'

export class ManualDownloader {
	private readonly manualRepository: ManualRepository
	private readonly localPdfStorageService: LocalPdfStorageService

	constructor({
		manualRepository,
		localPdfStorageService
	}: {
		manualRepository: ManualRepository
		localPdfStorageService: LocalPdfStorageService
	}) {
		this.manualRepository = manualRepository
		this.localPdfStorageService = localPdfStorageService
	}

	async run({ id }: { id: string }): Promise<{
		absolutePath: string
		originalFileName: string
		mimeType: string
	}> {
		const validId = new ManualId(id).value
		const manual = await this.manualRepository.findById(validId)
		if (!manual) {
			throw new ManualDoesNotExistError(validId)
		}
		if (!manual.filePath) {
			throw new ManualFileNotFoundError(validId)
		}

		const absolutePath = this.localPdfStorageService.resolveSafePath(manual.filePath)
		try {
			await fs.access(absolutePath)
		} catch {
			throw new ManualFileNotFoundError(validId)
		}

		return {
			absolutePath,
			originalFileName: manual.originalFileName ?? `${manual.slug}.pdf`,
			mimeType: manual.mimeType ?? 'application/pdf'
		}
	}
}

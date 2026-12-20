import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { type LocalPdfStorageService } from '../../../Shared/infrastructure/storage/LocalPdfStorageService'
import { Manual } from '../domain/entity/Manual'
import { ManualDoesNotExistError } from '../domain/errors/ManualErrors'
import { type ManualRepository } from '../domain/repository/ManualRepository'
import { ManualId } from '../domain/valueObject/ManualId'

export class ManualRemover {
	private readonly manualRepository: ManualRepository
	private readonly localPdfStorageService: LocalPdfStorageService
	private readonly eventBus: EventBus

	constructor({
		manualRepository,
		localPdfStorageService,
		eventBus
	}: {
		manualRepository: ManualRepository
		localPdfStorageService: LocalPdfStorageService
		eventBus: EventBus
	}) {
		this.manualRepository = manualRepository
		this.localPdfStorageService = localPdfStorageService
		this.eventBus = eventBus
	}

	async run({ id }: { id: string }): Promise<void> {
		const validId = new ManualId(id).value
		const stored = await this.manualRepository.findById(validId)
		if (!stored) {
			throw new ManualDoesNotExistError(validId)
		}

		const entity = Manual.fromPrimitives(stored)
		entity.delete()

		await this.manualRepository.remove(validId)
		await this.localPdfStorageService.deleteFile(stored.filePath)
		await this.eventBus.publish(entity.pullDomainEvents())
	}
}

import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { SoftwareLicense } from '../domain/entity/SoftwareLicense'
import { type SoftwareLicenseParams } from '../domain/entity/SoftwareLicense.dto'
import { SoftwareLicenseDoesNotExistError } from '../domain/errors/SoftwareLicenseErrors'
import { type SoftwareLicenseRepository } from '../domain/repository/SoftwareLicenseRepository'
import { SoftwareLicenseId } from '../domain/valueObject/SoftwareLicenseId'

export class SoftwareLicenseUpdater {
	private readonly softwareLicenseRepository: SoftwareLicenseRepository
	private readonly eventBus: EventBus

	constructor({
		softwareLicenseRepository,
		eventBus
	}: {
		softwareLicenseRepository: SoftwareLicenseRepository
		eventBus: EventBus
	}) {
		this.softwareLicenseRepository = softwareLicenseRepository
		this.eventBus = eventBus
	}

	async run({ id, params }: { id: string; params: Partial<SoftwareLicenseParams> }): Promise<void> {
		const validId = new SoftwareLicenseId(id).value
		const stored = await this.softwareLicenseRepository.findById(validId)
		if (!stored) {
			throw new SoftwareLicenseDoesNotExistError(validId)
		}

		const entity = SoftwareLicense.fromPrimitives(stored)
		let hasChanges = false

		if (params.licenseKey !== undefined && entity.licenseKeyValue !== (params.licenseKey ?? null)) {
			entity.updateLicenseKey(params.licenseKey)
			hasChanges = true
		}
		if (params.contractCode !== undefined && entity.contractCodeValue !== (params.contractCode ?? null)) {
			entity.updateContractCode(params.contractCode)
			hasChanges = true
		}
		if (params.totalSeats !== undefined && entity.totalSeatsValue !== (params.totalSeats ?? null)) {
			const activeCount = await this.softwareLicenseRepository.countActiveAssignments(validId)
			entity.updateTotalSeats(params.totalSeats, activeCount)
			hasChanges = true
		}
		if (params.purchaseDate !== undefined && entity.purchaseDateValue !== (params.purchaseDate ?? null)) {
			entity.updatePurchaseDate(params.purchaseDate)
			hasChanges = true
		}
		if (params.expirationDate !== undefined && entity.expirationDateValue !== (params.expirationDate ?? null)) {
			entity.updateExpirationDate(params.expirationDate)
			hasChanges = true
		}
		if (params.status !== undefined && entity.statusValue !== params.status) {
			entity.updateStatus(params.status)
			hasChanges = true
		}
		if (params.notes !== undefined && entity.notesValue !== (params.notes ?? null)) {
			entity.updateNotes(params.notes)
			hasChanges = true
		}

		if (hasChanges) {
			entity.registerUpdateEvent()
			await this.softwareLicenseRepository.save(entity.toPrimitives())
			await this.eventBus.publish(entity.pullDomainEvents())
		}
	}
}

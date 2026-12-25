import { OptimisticConcurrencyError } from '../../../Shared/domain/errors/OptimisticConcurrencyError'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { SoftwareLicense } from '../domain/entity/SoftwareLicense'
import { type SoftwareLicenseParams } from '../domain/entity/SoftwareLicense.dto'
import { SoftwareLicenseDoesNotExistError } from '../domain/errors/SoftwareLicenseErrors'
import { type SoftwareLicenseFieldChange } from '../domain/event/SoftwareLicenseEvents'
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

	async run({
		id,
		params
	}: {
		id: string
		params: Partial<SoftwareLicenseParams> & { version?: number }
	}): Promise<void> {
		const validId = new SoftwareLicenseId(id).value
		const stored = await this.softwareLicenseRepository.findById(validId)
		if (!stored) {
			throw new SoftwareLicenseDoesNotExistError(validId)
		}
		if (params.version !== undefined && Number(params.version) !== (stored.version ?? 0)) {
			throw new OptimisticConcurrencyError()
		}

		const entity = SoftwareLicense.fromPrimitives(stored)
		const changes: SoftwareLicenseFieldChange[] = []

		if (params.licenseKey !== undefined && entity.licenseKeyValue !== (params.licenseKey ?? null)) {
			changes.push({
				field: 'licenseKey',
				oldValue: entity.licenseKeyValue,
				newValue: params.licenseKey ?? null
			})
			entity.updateLicenseKey(params.licenseKey)
		}
		if (params.contractCode !== undefined && entity.contractCodeValue !== (params.contractCode ?? null)) {
			changes.push({
				field: 'contractCode',
				oldValue: entity.contractCodeValue,
				newValue: params.contractCode ?? null
			})
			entity.updateContractCode(params.contractCode)
		}
		if (params.totalSeats !== undefined && entity.totalSeatsValue !== (params.totalSeats ?? null)) {
			const activeCount = await this.softwareLicenseRepository.countActiveAssignments(validId)
			changes.push({
				field: 'totalSeats',
				oldValue: entity.totalSeatsValue,
				newValue: params.totalSeats ?? null
			})
			entity.updateTotalSeats(params.totalSeats, activeCount)
		}
		if (params.purchaseDate !== undefined && entity.purchaseDateValue !== (params.purchaseDate ?? null)) {
			changes.push({
				field: 'purchaseDate',
				oldValue: entity.purchaseDateValue,
				newValue: params.purchaseDate ?? null
			})
			entity.updatePurchaseDate(params.purchaseDate)
		}
		if (params.expirationDate !== undefined && entity.expirationDateValue !== (params.expirationDate ?? null)) {
			changes.push({
				field: 'expirationDate',
				oldValue: entity.expirationDateValue,
				newValue: params.expirationDate ?? null
			})
			entity.updateExpirationDate(params.expirationDate)
		}
		if (params.status !== undefined && entity.statusValue !== params.status) {
			changes.push({
				field: 'status',
				oldValue: entity.statusValue,
				newValue: params.status
			})
			entity.updateStatus(params.status)
		}
		if (params.notes !== undefined && entity.notesValue !== (params.notes ?? null)) {
			changes.push({
				field: 'notes',
				oldValue: entity.notesValue,
				newValue: params.notes ?? null
			})
			entity.updateNotes(params.notes)
		}

		if (changes.length > 0) {
			entity.registerUpdateEvent(changes)
			await this.softwareLicenseRepository.save(entity.toPrimitives())
			await this.eventBus.publish(entity.pullDomainEvents())
		}
	}
}

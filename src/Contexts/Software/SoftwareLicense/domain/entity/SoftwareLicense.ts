import { AggregateRoot } from '../../../../Shared/domain/AggregateRoot'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { SoftwareId } from '../../../Software/domain/valueObject/SoftwareId'
import { SoftwareLicenseId } from '../valueObject/SoftwareLicenseId'
import { SoftwareLicenseKey } from '../valueObject/SoftwareLicenseKey'
import { SoftwareContractCode } from '../valueObject/SoftwareContractCode'
import { SoftwareLicenseSeats } from '../valueObject/SoftwareLicenseSeats'
import { SoftwareLicenseDateOnly } from '../valueObject/SoftwareLicenseDateOnly'
import { SoftwareLicenseStatus } from '../valueObject/SoftwareLicenseStatus'
import { SoftwareLicenseNotes } from '../valueObject/SoftwareLicenseNotes'
import { SoftwareLicenseVersion } from '../valueObject/SoftwareLicenseVersion'
import {
	SoftwareLicenseCreatedDomainEvent,
	SoftwareLicenseRemovedDomainEvent,
	SoftwareLicenseUpdatedDomainEvent
} from '../event/SoftwareLicenseEvents'
import {
	type SoftwareLicenseDto,
	type SoftwareLicenseParams,
	type SoftwareLicensePrimitives,
	SoftwareLicenseStatusEnum
} from './SoftwareLicense.dto'

/**
 * @class SoftwareLicense
 * @description Aggregate Root representing a Software license contract, seat quota, and validity window.
 */
export class SoftwareLicense extends AggregateRoot {
	constructor(
		private readonly id: SoftwareLicenseId,
		private readonly softwareId: SoftwareId,
		private licenseKey: SoftwareLicenseKey,
		private contractCode: SoftwareContractCode,
		private totalSeats: SoftwareLicenseSeats,
		private purchaseDate: SoftwareLicenseDateOnly,
		private expirationDate: SoftwareLicenseDateOnly,
		private status: SoftwareLicenseStatus,
		private notes: SoftwareLicenseNotes,
		private readonly version: SoftwareLicenseVersion
	) {
		super()
		this.ensurePurchaseBeforeExpiration()
	}

	static create(params: SoftwareLicenseParams): SoftwareLicense {
		const id = SoftwareLicenseId.random()
		const softwareId = new SoftwareId(params.softwareId)

		const entity = new SoftwareLicense(
			id,
			softwareId,
			new SoftwareLicenseKey(params.licenseKey ?? null),
			new SoftwareContractCode(params.contractCode ?? null),
			new SoftwareLicenseSeats(params.totalSeats ?? null),
			new SoftwareLicenseDateOnly(params.purchaseDate ?? null),
			new SoftwareLicenseDateOnly(params.expirationDate ?? null),
			new SoftwareLicenseStatus(params.status ?? SoftwareLicenseStatusEnum.ACTIVE),
			new SoftwareLicenseNotes(params.notes ?? null),
			new SoftwareLicenseVersion(0)
		)

		entity.record(
			new SoftwareLicenseCreatedDomainEvent({
				aggregateId: id.value,
				softwareId: softwareId.value
			})
		)

		return entity
	}

	static fromPrimitives(primitives: SoftwareLicenseDto): SoftwareLicense {
		return new SoftwareLicense(
			new SoftwareLicenseId(primitives.id),
			new SoftwareId(primitives.softwareId),
			new SoftwareLicenseKey(primitives.licenseKey ?? null),
			new SoftwareContractCode(primitives.contractCode ?? null),
			new SoftwareLicenseSeats(primitives.totalSeats ?? null),
			new SoftwareLicenseDateOnly(primitives.purchaseDate ?? null),
			new SoftwareLicenseDateOnly(primitives.expirationDate ?? null),
			new SoftwareLicenseStatus(primitives.status),
			new SoftwareLicenseNotes(primitives.notes ?? null),
			new SoftwareLicenseVersion(primitives.version ?? 0)
		)
	}

	toPrimitives(): SoftwareLicensePrimitives {
		return {
			id: this.idValue,
			softwareId: this.softwareIdValue,
			licenseKey: this.licenseKeyValue,
			contractCode: this.contractCodeValue,
			totalSeats: this.totalSeatsValue,
			purchaseDate: this.purchaseDateValue,
			expirationDate: this.expirationDateValue,
			status: this.statusValue,
			notes: this.notesValue,
			version: this.versionValue
		}
	}

	private ensurePurchaseBeforeExpiration(): void {
		if (this.purchaseDateValue && this.expirationDateValue && this.purchaseDateValue > this.expirationDateValue) {
			throw new InvalidArgumentError('La fecha de compra no puede ser posterior a la fecha de expiración.')
		}
	}

	ensureCanBeAssigned(activeAssignmentsCount: number, now = new Date()): void {
		if (this.statusValue !== SoftwareLicenseStatusEnum.ACTIVE) {
			throw new InvalidArgumentError(`La licencia no está activa (estado actual: ${this.statusValue}).`)
		}
		const todayIso = now.toISOString().slice(0, 10)
		if (this.expirationDateValue && this.expirationDateValue < todayIso) {
			throw new InvalidArgumentError(`La licencia expiró el ${this.expirationDateValue}.`)
		}
		if (this.totalSeatsValue !== null && activeAssignmentsCount >= this.totalSeatsValue) {
			throw new InvalidArgumentError(
				`No quedan cupos disponibles en esta licencia (${activeAssignmentsCount}/${this.totalSeatsValue}).`
			)
		}
	}

	updateLicenseKey(value: string | null): void {
		this.licenseKey = new SoftwareLicenseKey(value)
	}

	updateContractCode(value: string | null): void {
		this.contractCode = new SoftwareContractCode(value)
	}

	updateTotalSeats(value: number | null, activeAssignmentsCount = 0): void {
		if (value !== null && value < activeAssignmentsCount) {
			throw new InvalidArgumentError(
				`No se pueden reducir los cupos a ${value} porque hay ${activeAssignmentsCount} asignaciones activas.`
			)
		}
		this.totalSeats = new SoftwareLicenseSeats(value)
	}

	updatePurchaseDate(value: string | null): void {
		this.purchaseDate = new SoftwareLicenseDateOnly(value)
		this.ensurePurchaseBeforeExpiration()
	}

	updateExpirationDate(value: string | null): void {
		this.expirationDate = new SoftwareLicenseDateOnly(value)
		this.ensurePurchaseBeforeExpiration()
	}

	updateStatus(value: SoftwareLicenseStatusEnum): void {
		this.status = new SoftwareLicenseStatus(value)
	}

	updateNotes(value: string | null): void {
		this.notes = new SoftwareLicenseNotes(value)
	}

	registerUpdateEvent(changes: Array<{ field: string; oldValue: unknown; newValue: unknown }> = []): void {
		this.record(
			new SoftwareLicenseUpdatedDomainEvent({
				aggregateId: this.idValue,
				softwareId: this.softwareIdValue,
				changes
			})
		)
	}

	delete(): void {
		this.record(
			new SoftwareLicenseRemovedDomainEvent({
				aggregateId: this.idValue,
				softwareId: this.softwareIdValue
			})
		)
	}

	get idValue(): string {
		return this.id.value
	}

	get softwareIdValue(): string {
		return this.softwareId.value
	}

	get licenseKeyValue(): string | null {
		return this.licenseKey.value
	}

	get contractCodeValue(): string | null {
		return this.contractCode.value
	}

	get totalSeatsValue(): number | null {
		return this.totalSeats.value
	}

	get purchaseDateValue(): string | null {
		return this.purchaseDate.value
	}

	get expirationDateValue(): string | null {
		return this.expirationDate.value
	}

	get statusValue(): SoftwareLicenseStatusEnum {
		return this.status.value
	}

	get notesValue(): string | null {
		return this.notes.value
	}

	get versionValue(): number {
		return this.version.value
	}
}

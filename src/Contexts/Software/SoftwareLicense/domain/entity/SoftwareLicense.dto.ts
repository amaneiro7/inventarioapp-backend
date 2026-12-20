import { type SoftwareDto } from '../../../Software/domain/entity/Software.dto'

export enum SoftwareLicenseStatusEnum {
	ACTIVE = 'ACTIVE',
	EXPIRED = 'EXPIRED',
	REVOKED = 'REVOKED'
}

export interface SoftwareLicense {
	id: string
	softwareId: string
	licenseKey: string | null
	contractCode: string | null
	totalSeats: number | null
	purchaseDate: string | null
	expirationDate: string | null
	status: SoftwareLicenseStatusEnum
	notes: string | null
	version: number
}

export type SoftwareLicensePrimitives = SoftwareLicense

export type SoftwareLicenseParams = Omit<SoftwareLicense, 'id' | 'version'>

export type SoftwareLicenseDto = SoftwareLicense & {
	software?: SoftwareDto
	createdAt?: Date
	updatedAt?: Date
}

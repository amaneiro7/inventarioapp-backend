export interface SoftwareProfileItemInput {
	softwareId: string
	defaultLicenseId?: string | null
	isRequired?: boolean
	notes?: string | null
}

export interface SoftwareProfileItemPrimitives {
	id: string
	profileId: string
	softwareId: string
	defaultLicenseId: string | null
	isRequired: boolean
	notes: string | null
}

export interface SoftwareProfileItemDto extends SoftwareProfileItemPrimitives {
	software?: {
		id: string
		name: string
		publisher: string
		softwareType: string
		approvalStatus: string
	}
	defaultLicense?: {
		id: string
		contractCode: string | null
		status: string
	} | null
}

export interface SoftwareProfile {
	id: string
	name: string
	description: string | null
	isBaseDefault: boolean
	isActive: boolean
	version: number
}

export interface SoftwareProfilePrimitives extends SoftwareProfile {
	items: SoftwareProfileItemPrimitives[]
	cargoIds: string[]
	categoryIds: string[]
}

export interface SoftwareProfileParams {
	name: string
	description?: string | null
	isBaseDefault?: boolean
	isActive?: boolean
	items: SoftwareProfileItemInput[]
	cargoIds?: string[]
	categoryIds?: string[]
	version?: number
}

export interface SoftwareProfileDto extends SoftwareProfile {
	items?: SoftwareProfileItemDto[]
	cargos?: Array<{ id: string; name: string }>
	categories?: Array<{ id: string; name: string }>
	createdAt?: Date
	updatedAt?: Date
}

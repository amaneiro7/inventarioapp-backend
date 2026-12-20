import { type OperatingSystemFamilyDto } from '../../../../Features/OperatingSystem/OperatingSystemFamily/domain/entity/OperatingSystemFamily.dto'

export enum SoftwareTypeEnum {
	OFFICE = 'OFFICE',
	ANTIVIRUS = 'ANTIVIRUS',
	ERP = 'ERP',
	DRIVER = 'DRIVER',
	UTILITY = 'UTILITY',
	DATABASE = 'DATABASE',
	REMOTE_ACCESS = 'REMOTE_ACCESS',
	NETWORK = 'NETWORK',
	CUSTOM = 'CUSTOM'
}

export enum SoftwareLicenseModelEnum {
	FREEWARE = 'FREEWARE',
	OPEN_SOURCE = 'OPEN_SOURCE',
	PERPETUAL = 'PERPETUAL',
	SUBSCRIPTION = 'SUBSCRIPTION',
	OEM = 'OEM',
	VOLUME = 'VOLUME'
}

export enum SoftwareApprovalStatusEnum {
	APPROVED = 'APPROVED',
	RESTRICTED = 'RESTRICTED',
	PROHIBITED = 'PROHIBITED',
	DEPRECATED = 'DEPRECATED'
}

export interface Software {
	id: string
	name: string
	publisher: string
	softwareType: SoftwareTypeEnum
	licenseModel: SoftwareLicenseModelEnum
	approvalStatus: SoftwareApprovalStatusEnum
	officialUrl: string | null
	description: string | null
	isActive: boolean
	version: number
}

export type SoftwarePrimitives = Software & {
	compatibleOsFamilies?: string[]
}

export type SoftwareParams = Omit<SoftwarePrimitives, 'id' | 'version'>

export type SoftwareDto = Software & {
	compatibleOsFamilies?: OperatingSystemFamilyDto[]
	createdAt?: Date
	updatedAt?: Date
}

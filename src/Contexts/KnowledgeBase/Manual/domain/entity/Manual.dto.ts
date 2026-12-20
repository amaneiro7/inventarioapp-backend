import { type CategoryDto } from '../../../../Category/Category/domain/entity/Category.dto'
import { type ModelSeriesDto } from '../../../../ModelSeries/ModelSeries/domain/dto/ModelSeries.dto'
import { type SoftwareDto } from '../../../../Software/Software/domain/entity/Software.dto'
import { type OperatingSystemFamilyDto } from '../../../../Features/OperatingSystem/OperatingSystemFamily/domain/entity/OperatingSystemFamily.dto'
import { type UserDto } from '../../../../User/user/domain/entity/User.dto'

export enum ManualTypeEnum {
	INSTALLATION = 'INSTALLATION',
	CONFIGURATION = 'CONFIGURATION',
	USER_GUIDE = 'USER_GUIDE',
	MAINTENANCE = 'MAINTENANCE',
	TROUBLESHOOTING = 'TROUBLESHOOTING',
	POLICY = 'POLICY'
}

export enum ManualFormatEnum {
	MARKDOWN = 'MARKDOWN',
	PDF = 'PDF',
	HYBRID = 'HYBRID'
}

export enum ManualStatusEnum {
	DRAFT = 'DRAFT',
	PUBLISHED = 'PUBLISHED',
	ARCHIVED = 'ARCHIVED'
}

export interface Manual {
	id: string
	title: string
	slug: string
	summary: string | null
	manualType: ManualTypeEnum
	format: ManualFormatEnum
	content: string | null
	filePath: string | null
	originalFileName: string | null
	fileSizeBytes: number | null
	mimeType: string | null
	documentVersion: string
	status: ManualStatusEnum
	authorUserId: string
	updatedByUserId: string | null
	publishedAt: Date | null
	version: number
}

export type ManualPrimitives = Manual & {
	categoryIds?: string[]
	modelIds?: string[]
	softwareIds?: string[]
	operatingSystemFamilyIds?: string[]
}

export type ManualParams = Omit<ManualPrimitives, 'id' | 'slug' | 'version' | 'publishedAt'> & {
	slug?: string
	publishedAt?: Date | null
}

export type ManualDto = Manual & {
	author?: UserDto
	updatedBy?: UserDto | null
	categories?: CategoryDto[]
	models?: ModelSeriesDto[]
	softwares?: SoftwareDto[]
	operatingSystemFamilies?: OperatingSystemFamilyDto[]
	createdAt?: Date
	updatedAt?: Date
}

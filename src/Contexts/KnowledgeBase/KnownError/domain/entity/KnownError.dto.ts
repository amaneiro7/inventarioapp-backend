import { type CategoryDto } from '../../../../Category/Category/domain/entity/Category.dto'
import { type ModelSeriesDto } from '../../../../ModelSeries/ModelSeries/domain/dto/ModelSeries.dto'
import { type SoftwareDto } from '../../../../Software/Software/domain/entity/Software.dto'
import { type OperatingSystemFamilyDto } from '../../../../Features/OperatingSystem/OperatingSystemFamily/domain/entity/OperatingSystemFamily.dto'
import { type UserDto } from '../../../../User/user/domain/entity/User.dto'

export enum KnownErrorSeverityEnum {
	LOW = 'LOW',
	MEDIUM = 'MEDIUM',
	HIGH = 'HIGH',
	CRITICAL = 'CRITICAL'
}

export enum KnownErrorStatusEnum {
	DRAFT = 'DRAFT',
	ACTIVE = 'ACTIVE',
	MITIGATED = 'MITIGATED',
	OBSOLETE = 'OBSOLETE'
}

export interface KnownError {
	id: string
	code: string
	technicalCode: string | null
	title: string
	symptoms: string
	rootCause: string | null
	resolutionSteps: string
	workaround: string | null
	severity: KnownErrorSeverityEnum
	status: KnownErrorStatusEnum
	occurrenceCount: number
	reportedByUserId: string
	verifiedByUserId: string | null
	version: number
}

export type KnownErrorPrimitives = KnownError & {
	categoryIds?: string[]
	modelIds?: string[]
	softwareIds?: string[]
	operatingSystemFamilyIds?: string[]
}

export type KnownErrorParams = Omit<KnownErrorPrimitives, 'id' | 'occurrenceCount' | 'version'> & {
	occurrenceCount?: number
}

export type KnownErrorDto = KnownError & {
	reportedBy?: UserDto
	verifiedBy?: UserDto | null
	categories?: CategoryDto[]
	models?: ModelSeriesDto[]
	softwares?: SoftwareDto[]
	operatingSystemFamilies?: OperatingSystemFamilyDto[]
	createdAt?: Date
	updatedAt?: Date
}

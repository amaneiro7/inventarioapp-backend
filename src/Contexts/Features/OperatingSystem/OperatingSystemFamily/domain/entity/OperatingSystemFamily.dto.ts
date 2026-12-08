import type { Primitives } from '../../../../../Shared/domain/value-object/Primitives'
import type { OperatingSystemFamilyId } from '../valueObject/OperatingSystemFamilyId'
import type { OperatingSystemFamilyName } from '../valueObject/OperatingSystemFamilyName'
import type { OperatingSystemDto } from '../../../OperatingSystem/domain/entity/OperatingSystem.dto'

/**
 * @interface OperatingSystemFamily
 * @description Defines the core properties of an OperatingSystemFamily entity.
 */
export interface OperatingSystemFamily {
	id: Primitives<OperatingSystemFamilyId>
	name: Primitives<OperatingSystemFamilyName>
}

export type OperatingSystemFamilyParams = Omit<OperatingSystemFamily, 'id'>

export type OperatingSystemFamilyChangeFields = keyof Omit<OperatingSystemFamilyPrimitives, 'id'>

/**
 * @type OperatingSystemFamilyPrimitives
 * @description Represents the primitive, serializable state of an OperatingSystemFamily entity.
 */
export type OperatingSystemFamilyPrimitives = OperatingSystemFamily

/**
 * @type OperatingSystemFamilyDto
 * @description Represents a Data Transfer Object (DTO) for the OperatingSystemFamily entity.
 */
export type OperatingSystemFamilyDto = OperatingSystemFamily & {
	versions?: OperatingSystemDto[]
}

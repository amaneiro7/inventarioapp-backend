import type { Primitives } from '../../../../../Shared/domain/value-object/Primitives'
import type { OperatingSystemBuildNumber } from '../valueObject/OperatingSystemBuildNumber'
import type { OperatingSystemFamilyId } from '../../../OperatingSystemFamily/domain/valueObject/OperatingSystemFamilyId'
import type { OperatingSystemId } from '../valueObject/OperatingSystemId'
import type { OperatingSystemName } from '../valueObject/OperatingSystemName'
import type { OperatingSystemVersion } from '../valueObject/OperatingSystemVersion'
import type { OperatingSystemFamilyDto } from '../../../OperatingSystemFamily/domain/entity/OperatingSystemFamily.dto'

/**
 * @interface OperatingSystem
 * @description Defines the core properties of an OperatingSystem entity.
 */
export interface OperatingSystem {
	id: Primitives<OperatingSystemId>
	name: Primitives<OperatingSystemName>
	buildNumber: Primitives<OperatingSystemBuildNumber>
	version: Primitives<OperatingSystemVersion>
	operatingSystemFamilyId: Primitives<OperatingSystemFamilyId>
}

/**
 * @type OperatingSystemPrimitives
 * @description Represents the primitive, serializable state of an OperatingSystem entity.
 */
export type OperatingSystemPrimitives = OperatingSystem

export type OperatingSystemParams = Omit<OperatingSystem, 'id'>

/**
 * @type OperatingSystemDto
 * @description Represents a Data Transfer Object (DTO) for the OperatingSystem entity.
 */
export type OperatingSystemDto = OperatingSystem & {
	operatingSystemfamily: Omit<OperatingSystemFamilyDto, 'versions'>
}

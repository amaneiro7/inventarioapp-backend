import { type Criteria } from '../../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../../Shared/domain/ResponseType'
import { type OperatingSystemDto, type OperatingSystemPrimitives } from '../entity/OperatingSystem.dto'
import { type Primitives } from '../../../../../Shared/domain/value-object/Primitives'
import { type OperatingSystemId } from '../valueObject/OperatingSystemId'

/**
 * @abstract
 * @class OperatingSystemRepository
 * @description Defines the contract for data persistence operations related to the OperatingSystem entity.
 */
export abstract class OperatingSystemRepository {
	abstract searchAll(criteria: Criteria): Promise<ResponseDB<OperatingSystemDto>>
	abstract findById(id: Primitives<OperatingSystemId>): Promise<OperatingSystemDto | null>
	abstract findByIds(ids: Array<Primitives<OperatingSystemId>>): Promise<OperatingSystemDto[]>
	abstract findByName(name: string): Promise<OperatingSystemDto | null>
	abstract findByVersion(version: string): Promise<OperatingSystemDto | null>
	abstract findByBuildNumber(buildNumber: string): Promise<OperatingSystemDto | null>
	abstract getNextId(): Promise<Primitives<OperatingSystemId>>
	abstract hasActiveReferences(id: Primitives<OperatingSystemId>): Promise<boolean>
	abstract save(payload: OperatingSystemPrimitives): Promise<void>
	abstract remove(id: Primitives<OperatingSystemId>): Promise<void>
}

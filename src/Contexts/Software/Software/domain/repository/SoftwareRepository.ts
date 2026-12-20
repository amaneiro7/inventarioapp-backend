import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'
import { type SoftwareDto, type SoftwarePrimitives } from '../entity/Software.dto'

export abstract class SoftwareRepository {
	abstract searchAll(criteria: Criteria): Promise<ResponseDB<SoftwareDto>>
	abstract findById(id: string): Promise<SoftwareDto | null>
	abstract findByIds(ids: string[]): Promise<SoftwareDto[]>
	abstract findByName(name: string): Promise<SoftwareDto | null>
	abstract hasActiveReferences(id: string): Promise<boolean>
	abstract save(payload: SoftwarePrimitives): Promise<void>
	abstract remove(id: string): Promise<void>
}

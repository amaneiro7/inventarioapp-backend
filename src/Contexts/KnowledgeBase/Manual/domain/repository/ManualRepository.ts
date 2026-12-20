import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'
import { type ManualDto, type ManualPrimitives } from '../entity/Manual.dto'

export abstract class ManualRepository {
	abstract searchAll(criteria: Criteria): Promise<ResponseDB<ManualDto>>
	abstract findById(id: string): Promise<ManualDto | null>
	abstract findBySlug(slug: string): Promise<ManualDto | null>
	abstract save(payload: ManualPrimitives): Promise<void>
	abstract remove(id: string): Promise<void>
}

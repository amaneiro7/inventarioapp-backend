import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'
import { type KnownErrorDto, type KnownErrorPrimitives } from '../entity/KnownError.dto'

export abstract class KnownErrorRepository {
	abstract searchAll(criteria: Criteria): Promise<ResponseDB<KnownErrorDto>>
	abstract findById(id: string): Promise<KnownErrorDto | null>
	abstract findByCode(code: string): Promise<KnownErrorDto | null>
	abstract save(payload: KnownErrorPrimitives): Promise<void>
	abstract remove(id: string): Promise<void>
}

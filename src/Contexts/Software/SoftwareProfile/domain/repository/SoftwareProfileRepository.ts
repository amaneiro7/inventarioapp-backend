import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'
import { type SoftwareProfileDto, type SoftwareProfilePrimitives } from '../entity/SoftwareProfile.dto'

export interface SoftwareProfileRepository {
	searchAll(criteria: Criteria): Promise<ResponseDB<SoftwareProfileDto>>
	findById(id: string): Promise<SoftwareProfileDto | null>
	findByIds(ids: string[]): Promise<SoftwareProfileDto[]>
	findByName(name: string): Promise<SoftwareProfileDto | null>
	findApplicableForDevice(params: { cargoId: string | null; categoryId: string }): Promise<SoftwareProfileDto[]>
	save(payload: SoftwareProfilePrimitives): Promise<void>
	remove(id: string): Promise<void>
}

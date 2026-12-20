import { type Transaction } from 'sequelize'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'
import { type SoftwareLicenseDto, type SoftwareLicensePrimitives } from '../entity/SoftwareLicense.dto'

export abstract class SoftwareLicenseRepository {
	abstract searchAll(criteria: Criteria): Promise<ResponseDB<SoftwareLicenseDto>>
	abstract findById(id: string, transaction?: Transaction): Promise<SoftwareLicenseDto | null>
	abstract countActiveAssignments(licenseId: string, transaction?: Transaction): Promise<number>
	abstract save(payload: SoftwareLicensePrimitives, transaction?: Transaction): Promise<void>
	abstract remove(id: string): Promise<void>
}

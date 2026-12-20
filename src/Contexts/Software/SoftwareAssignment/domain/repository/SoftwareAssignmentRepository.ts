import { type Transaction } from 'sequelize'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'
import { type SoftwareAssignmentDto, type SoftwareAssignmentPrimitives } from '../entity/SoftwareAssignment.dto'

export abstract class SoftwareAssignmentRepository {
	abstract searchAll(criteria: Criteria): Promise<ResponseDB<SoftwareAssignmentDto>>
	abstract findById(id: string): Promise<SoftwareAssignmentDto | null>
	abstract findActiveDuplicate(params: {
		softwareId: string
		deviceId: string | null
		employeeId: string | null
		transaction?: Transaction
	}): Promise<SoftwareAssignmentDto | null>
	abstract save(payload: SoftwareAssignmentPrimitives, transaction?: Transaction): Promise<void>
}

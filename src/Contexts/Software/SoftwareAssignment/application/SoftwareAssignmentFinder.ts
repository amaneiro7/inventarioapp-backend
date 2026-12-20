import { SoftwareAssignmentDoesNotExistError } from '../domain/errors/SoftwareAssignmentErrors'
import { SoftwareAssignmentId } from '../domain/valueObject/SoftwareAssignmentId'
import { type SoftwareAssignmentDto } from '../domain/entity/SoftwareAssignment.dto'
import { type SoftwareAssignmentRepository } from '../domain/repository/SoftwareAssignmentRepository'

export class SoftwareAssignmentFinder {
	private readonly softwareAssignmentRepository: SoftwareAssignmentRepository

	constructor({ softwareAssignmentRepository }: { softwareAssignmentRepository: SoftwareAssignmentRepository }) {
		this.softwareAssignmentRepository = softwareAssignmentRepository
	}

	async run({ id }: { id: string }): Promise<SoftwareAssignmentDto> {
		const validId = new SoftwareAssignmentId(id).value
		const assignment = await this.softwareAssignmentRepository.findById(validId)
		if (!assignment) {
			throw new SoftwareAssignmentDoesNotExistError(validId)
		}
		return assignment
	}
}

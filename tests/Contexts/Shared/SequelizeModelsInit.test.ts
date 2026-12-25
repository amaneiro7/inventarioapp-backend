import { Sequelize } from 'sequelize'
import { initializeModels } from '../../../src/Contexts/Shared/infrastructure/persistance/Sequelize/initializeModels'
import * as SoftwareSchemaModule from '../../../src/Contexts/Software/Software/infrastructure/sequelize/SoftwareSchema'
import * as SoftwareLicenseSchemaModule from '../../../src/Contexts/Software/SoftwareLicense/infrastructure/sequelize/SoftwareLicenseSchema'
import * as SoftwareAssignmentSchemaModule from '../../../src/Contexts/Software/SoftwareAssignment/infrastructure/sequelize/SoftwareAssignmentSchema'
import * as SoftwareProfileSchemaModule from '../../../src/Contexts/Software/SoftwareProfile/infrastructure/sequelize/SoftwareProfileSchema'
import * as SoftwareProfileItemSchemaModule from '../../../src/Contexts/Software/SoftwareProfile/infrastructure/sequelize/SoftwareProfileItemSchema'
import * as ManualSchemaModule from '../../../src/Contexts/KnowledgeBase/Manual/infrastructure/sequelize/ManualSchema'
import * as KnownErrorSchemaModule from '../../../src/Contexts/KnowledgeBase/KnownError/infrastructure/sequelize/KnownErrorSchema'
import * as TaskSchemaModule from '../../../src/Contexts/Todo/infrastructure/sequelize/TaskSchema'
import * as TodoBatchSchemaModule from '../../../src/Contexts/Todo/infrastructure/sequelize/TodoBatchSchema'
import * as TodoChecklistItemSchemaModule from '../../../src/Contexts/Todo/infrastructure/sequelize/TodoChecklistItemSchema'
import * as TodoCommentSchemaModule from '../../../src/Contexts/Todo/infrastructure/sequelize/TodoCommentSchema'

describe('Sequelize Software & KnowledgeBase Schemas', () => {
	it('should export Model class as first export for initializeModels auto-discovery', () => {
		expect(Object.keys(SoftwareSchemaModule)[0]).toBe('SoftwareModel')
		expect(Object.keys(SoftwareLicenseSchemaModule)[0]).toBe('SoftwareLicenseModel')
		expect(Object.keys(SoftwareAssignmentSchemaModule)[0]).toBe('SoftwareAssignmentModel')
		expect(Object.keys(SoftwareProfileSchemaModule)[0]).toBe('SoftwareProfileModel')
		expect(Object.keys(SoftwareProfileItemSchemaModule)[0]).toBe('SoftwareProfileItemModel')
		expect(Object.keys(ManualSchemaModule)[0]).toBe('ManualModel')
		expect(Object.keys(KnownErrorSchemaModule)[0]).toBe('KnownErrorModel')
		expect(Object.keys(TaskSchemaModule)[0]).toBe('TaskModel')
		expect(Object.keys(TodoBatchSchemaModule)[0]).toBe('TodoBatchModel')
		expect(Object.keys(TodoChecklistItemSchemaModule)[0]).toBe('TodoChecklistItemModel')
		expect(Object.keys(TodoCommentSchemaModule)[0]).toBe('TodoCommentModel')
	})

	it('should initialize and associate all models including Software and KnowledgeBase schemas', async () => {
		const sequelize = new Sequelize('postgres://user:pass@localhost:5432/test_db', { logging: false })
		await initializeModels(sequelize)

		expect(sequelize.models.Software).toBeDefined()
		expect(sequelize.models.SoftwareLicense).toBeDefined()
		expect(sequelize.models.SoftwareAssignment).toBeDefined()
		expect(sequelize.models.SoftwareProfile).toBeDefined()
		expect(sequelize.models.SoftwareProfileItem).toBeDefined()
		expect(sequelize.models.Manual).toBeDefined()
		expect(Object.keys(sequelize.models.SoftwareProfile.associations)).toEqual(
			expect.arrayContaining(['items', 'cargos', 'categories'])
		)
		expect(sequelize.models.Task).toBeDefined()
		expect(sequelize.models.TodoBatch).toBeDefined()
		expect(sequelize.models.TodoChecklistItem).toBeDefined()
		expect(sequelize.models.TodoComment).toBeDefined()
		expect(Object.keys(sequelize.models.Task.associations)).toEqual(
			expect.arrayContaining([
				'creator',
				'assignedUser',
				'unidad',
				'device',
				'location',
				'employee',
				'batch',
				'checklistItems',
				'comments'
			])
		)
		expect(sequelize.models.KnownError).toBeDefined()

		expect(Object.keys(sequelize.models.Software.associations)).toEqual(
			expect.arrayContaining(['compatibleOsFamilies', 'licenses', 'assignments', 'manuals', 'knownErrors'])
		)
		expect(Object.keys(sequelize.models.Manual.associations)).toEqual(
			expect.arrayContaining([
				'author',
				'updatedBy',
				'categories',
				'models',
				'softwares',
				'operatingSystemFamilies'
			])
		)
		expect(Object.keys(sequelize.models.KnownError.associations)).toEqual(
			expect.arrayContaining([
				'reportedBy',
				'verifiedBy',
				'categories',
				'models',
				'softwares',
				'operatingSystemFamilies'
			])
		)

		expect((sequelize.models.KnownError.associations.models as unknown as { otherKey: string }).otherKey).toBe(
			'modelId'
		)
		expect((sequelize.models.Manual.associations.models as unknown as { otherKey: string }).otherKey).toBe(
			'modelId'
		)
		expect((sequelize.models.Model.associations.knownErrors as unknown as { foreignKey: string }).foreignKey).toBe(
			'modelId'
		)
		expect((sequelize.models.Model.associations.manuals as unknown as { foreignKey: string }).foreignKey).toBe(
			'modelId'
		)

		const implicitJoinModels = [
			'software_os_compatibility',
			'manual_categories',
			'manual_models',
			'manual_software',
			'manual_os_families',
			'known_error_categories',
			'known_error_models',
			'known_error_software',
			'known_error_os_families'
		]
		for (const modelName of implicitJoinModels) {
			const joinModel = sequelize.models[modelName] as unknown as {
				options: { version?: boolean }
				rawAttributes: Record<string, unknown>
			}
			expect(joinModel).toBeDefined()
			expect(joinModel.options.version).toBeFalsy()
			expect(joinModel.rawAttributes.version).toBeUndefined()
		}
	})
})

import { Sequelize } from 'sequelize'
import { initializeModels } from '../../../src/Contexts/Shared/infrastructure/persistance/Sequelize/initializeModels'
import * as SoftwareSchemaModule from '../../../src/Contexts/Software/Software/infrastructure/sequelize/SoftwareSchema'
import * as SoftwareLicenseSchemaModule from '../../../src/Contexts/Software/SoftwareLicense/infrastructure/sequelize/SoftwareLicenseSchema'
import * as SoftwareAssignmentSchemaModule from '../../../src/Contexts/Software/SoftwareAssignment/infrastructure/sequelize/SoftwareAssignmentSchema'
import * as ManualSchemaModule from '../../../src/Contexts/KnowledgeBase/Manual/infrastructure/sequelize/ManualSchema'
import * as KnownErrorSchemaModule from '../../../src/Contexts/KnowledgeBase/KnownError/infrastructure/sequelize/KnownErrorSchema'

describe('Sequelize Software & KnowledgeBase Schemas', () => {
	it('should export Model class as first export for initializeModels auto-discovery', () => {
		expect(Object.keys(SoftwareSchemaModule)[0]).toBe('SoftwareModel')
		expect(Object.keys(SoftwareLicenseSchemaModule)[0]).toBe('SoftwareLicenseModel')
		expect(Object.keys(SoftwareAssignmentSchemaModule)[0]).toBe('SoftwareAssignmentModel')
		expect(Object.keys(ManualSchemaModule)[0]).toBe('ManualModel')
		expect(Object.keys(KnownErrorSchemaModule)[0]).toBe('KnownErrorModel')
	})

	it('should initialize and associate all models including Software and KnowledgeBase schemas', async () => {
		const sequelize = new Sequelize('postgres://user:pass@localhost:5432/test_db', { logging: false })
		await initializeModels(sequelize)

		expect(sequelize.models.Software).toBeDefined()
		expect(sequelize.models.SoftwareLicense).toBeDefined()
		expect(sequelize.models.SoftwareAssignment).toBeDefined()
		expect(sequelize.models.Manual).toBeDefined()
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
	})
})

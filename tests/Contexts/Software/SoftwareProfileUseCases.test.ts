import { randomUUID } from 'node:crypto'
import { SoftwareProfile } from '../../../src/Contexts/Software/SoftwareProfile/domain/entity/SoftwareProfile'
import { SoftwareProfileCreator } from '../../../src/Contexts/Software/SoftwareProfile/application/SoftwareProfileCreator'
import { SoftwareProfileUpdater } from '../../../src/Contexts/Software/SoftwareProfile/application/SoftwareProfileUpdater'
import { SoftwareProfileApplier } from '../../../src/Contexts/Software/SoftwareProfile/application/SoftwareProfileApplier'
import { DeviceSoftwareComplianceChecker } from '../../../src/Contexts/Software/SoftwareProfile/application/DeviceSoftwareComplianceChecker'
import { SoftwareAssignmentStatusEnum } from '../../../src/Contexts/Software/SoftwareAssignment/domain/entity/SoftwareAssignment.dto'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { OptimisticConcurrencyError } from '../../../src/Contexts/Shared/domain/errors/OptimisticConcurrencyError'

describe('SoftwareProfile Use Cases & Compliance', () => {
	it('creates and updates SoftwareProfile with optimistic concurrency and duplicate software guard', async () => {
		const sw1 = randomUUID()
		const sw2 = randomUUID()
		const cargoId = randomUUID()

		expect(() =>
			SoftwareProfile.create({
				name: 'Base',
				items: [{ softwareId: sw1 }, { softwareId: sw1 }]
			})
		).toThrow(InvalidArgumentError)

		const profileRepo = {
			findByName: jest.fn().mockResolvedValue(null),
			findById: jest.fn(),
			save: jest.fn().mockResolvedValue(undefined)
		}
		const swRepo = { findById: jest.fn().mockResolvedValue({ id: sw1 }) }
		const licRepo = { findById: jest.fn() }
		const cargoRepo = { findByIds: jest.fn().mockResolvedValue([{ id: cargoId }]) }
		const catRepo = { findByIds: jest.fn().mockResolvedValue([]) }
		const eventBus = { publish: jest.fn().mockResolvedValue(undefined), addSubscribers: jest.fn() }

		const creator = new SoftwareProfileCreator({
			softwareProfileRepository: profileRepo as never,
			softwareRepository: swRepo as never,
			softwareLicenseRepository: licRepo as never,
			cargoRepository: cargoRepo as never,
			categoryRepository: catRepo as never,
			eventBus
		})

		const created = await creator.run({
			name: 'Estándar Cajero',
			isBaseDefault: false,
			cargoIds: [cargoId],
			items: [{ softwareId: sw1, isRequired: true }]
		})
		expect(created.id).toBeDefined()
		expect(profileRepo.save).toHaveBeenCalledTimes(1)

		profileRepo.findById.mockResolvedValueOnce({
			id: created.id,
			name: 'Estándar Cajero',
			description: null,
			isBaseDefault: false,
			isActive: true,
			version: 2,
			items: [
				{
					id: randomUUID(),
					profileId: created.id,
					softwareId: sw1,
					defaultLicenseId: null,
					isRequired: true,
					notes: null
				}
			],
			cargos: [{ id: cargoId, name: 'Cajero' }],
			categories: []
		})

		const updater = new SoftwareProfileUpdater({
			softwareProfileRepository: profileRepo as never,
			softwareRepository: swRepo as never,
			softwareLicenseRepository: licRepo as never,
			cargoRepository: cargoRepo as never,
			categoryRepository: catRepo as never,
			eventBus
		})

		await expect(updater.run({ id: created.id, params: { name: 'Otro', version: 1 } })).rejects.toThrow(
			OptimisticConcurrencyError
		)

		profileRepo.findById.mockResolvedValueOnce({
			id: created.id,
			name: 'Estándar Cajero',
			description: null,
			isBaseDefault: false,
			isActive: true,
			version: 2,
			items: [
				{
					id: randomUUID(),
					profileId: created.id,
					softwareId: sw1,
					defaultLicenseId: null,
					isRequired: true,
					notes: null
				}
			],
			cargos: [{ id: cargoId, name: 'Cajero' }],
			categories: []
		})
		await updater.run({
			id: created.id,
			params: {
				items: [
					{ softwareId: sw1, isRequired: true },
					{ softwareId: sw2, isRequired: false }
				],
				version: 2
			}
		})
		expect(profileRepo.save).toHaveBeenCalledTimes(2)
	})

	it('applies missing profile software to Device without duplicating existing ones and reports compliance gaps', async () => {
		const deviceId = randomUUID()
		const cargoId = randomUUID()
		const baseProfileId = randomUUID()
		const cargoProfileId = randomUUID()
		const swBase = randomUUID()
		const swCargoReq = randomUUID()
		const swCargoOpt = randomUUID()
		const swExtra = randomUUID()

		const applicableProfiles = [
			{
				id: baseProfileId,
				name: 'Base Corporativo',
				description: null,
				isBaseDefault: true,
				isActive: true,
				version: 0,
				items: [
					{
						id: randomUUID(),
						profileId: baseProfileId,
						softwareId: swBase,
						defaultLicenseId: null,
						isRequired: true,
						notes: null,
						software: {
							id: swBase,
							name: 'Antivirus',
							publisher: 'AV',
							softwareType: 'ANTIVIRUS',
							approvalStatus: 'APPROVED'
						}
					}
				]
			},
			{
				id: cargoProfileId,
				name: 'Cajero Agencia',
				description: null,
				isBaseDefault: false,
				isActive: true,
				version: 0,
				items: [
					{
						id: randomUUID(),
						profileId: cargoProfileId,
						softwareId: swCargoReq,
						defaultLicenseId: null,
						isRequired: true,
						notes: null,
						software: {
							id: swCargoReq,
							name: 'Sistema Caja',
							publisher: 'Core',
							softwareType: 'ERP',
							approvalStatus: 'APPROVED'
						}
					},
					{
						id: randomUUID(),
						profileId: cargoProfileId,
						softwareId: swCargoOpt,
						defaultLicenseId: null,
						isRequired: false,
						notes: null,
						software: {
							id: swCargoOpt,
							name: 'Lector PDF',
							publisher: 'PDF',
							softwareType: 'UTILITY',
							approvalStatus: 'APPROVED'
						}
					}
				]
			}
		]

		const profileRepo = {
			findApplicableForDevice: jest.fn().mockResolvedValue(applicableProfiles)
		}
		const deviceRepo = {
			findById: jest.fn().mockResolvedValue({
				id: deviceId,
				categoryId: '1',
				employeeId: randomUUID(),
				employee: { cargoId }
			})
		}
		const assignRepo = {
			findActiveDuplicate: jest
				.fn()
				.mockImplementation(async ({ softwareId }: { softwareId: string }) =>
					softwareId === swBase ? { id: 'existing-assign' } : null
				),
			searchAll: jest.fn().mockResolvedValue({
				total: 2,
				data: [
					{
						id: 'a1',
						softwareId: swBase,
						status: SoftwareAssignmentStatusEnum.ACTIVE,
						software: { name: 'Antivirus' }
					},
					{
						id: 'a2',
						softwareId: swExtra,
						status: SoftwareAssignmentStatusEnum.ACTIVE,
						software: { name: 'Zoom' }
					}
				]
			})
		}
		const assigner = { run: jest.fn().mockResolvedValue(undefined) }
		const eventBus = { publish: jest.fn().mockResolvedValue(undefined), addSubscribers: jest.fn() }

		const checker = new DeviceSoftwareComplianceChecker({
			softwareProfileRepository: profileRepo as never,
			deviceRepository: deviceRepo as never,
			employeeRepository: { findById: jest.fn() } as never,
			softwareAssignmentRepository: assignRepo as never
		})

		const compliance = await checker.run({ deviceId })
		expect(compliance.isCompliant).toBe(false)
		expect(compliance.missingRequired.map(m => m.softwareId)).toEqual([swCargoReq])
		expect(compliance.missingOptional.map(m => m.softwareId)).toEqual([swCargoOpt])
		expect(compliance.extraAssigned.map(e => e.softwareId)).toEqual([swExtra])

		const applier = new SoftwareProfileApplier({
			softwareProfileRepository: profileRepo as never,
			deviceRepository: deviceRepo as never,
			employeeRepository: { findById: jest.fn() } as never,
			softwareAssignmentRepository: assignRepo as never,
			softwareAssigner: assigner as never,
			eventBus
		})

		const applyResult = await applier.run({ deviceId, onlyRequired: false })
		expect(applyResult.skippedAlreadyAssignedCount).toBe(1)
		expect(applyResult.appliedSoftwareIds).toEqual([swCargoReq, swCargoOpt])
		expect(assigner.run).toHaveBeenCalledTimes(2)
	})
})

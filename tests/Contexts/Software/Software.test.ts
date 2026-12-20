import { randomUUID } from 'node:crypto'
import { Software } from '../../../src/Contexts/Software/Software/domain/entity/Software'
import {
	SoftwareApprovalStatusEnum,
	SoftwareLicenseModelEnum,
	SoftwareTypeEnum
} from '../../../src/Contexts/Software/Software/domain/entity/Software.dto'
import { SoftwareCreatedDomainEvent } from '../../../src/Contexts/Software/Software/domain/event/SoftwareCreatedDomainEvent'
import { SoftwareLicense } from '../../../src/Contexts/Software/SoftwareLicense/domain/entity/SoftwareLicense'
import { SoftwareLicenseStatusEnum } from '../../../src/Contexts/Software/SoftwareLicense/domain/entity/SoftwareLicense.dto'
import { SoftwareAssignment } from '../../../src/Contexts/Software/SoftwareAssignment/domain/entity/SoftwareAssignment'
import { SoftwareAssignmentStatusEnum } from '../../../src/Contexts/Software/SoftwareAssignment/domain/entity/SoftwareAssignment.dto'
import {
	SoftwareAssignedDomainEvent,
	SoftwareUnassignedDomainEvent
} from '../../../src/Contexts/Software/SoftwareAssignment/domain/event/SoftwareAssignmentEvents'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'

describe('Software Domain Entities & Value Objects', () => {
	it('should create Software with valid Value Objects and emit SoftwareCreatedDomainEvent', () => {
		const software = Software.create({
			name: 'FortiClient VPN',
			publisher: 'Fortinet',
			softwareType: SoftwareTypeEnum.NETWORK,
			licenseModel: SoftwareLicenseModelEnum.SUBSCRIPTION,
			approvalStatus: SoftwareApprovalStatusEnum.APPROVED,
			officialUrl: 'https://www.fortinet.com',
			description: 'Cliente VPN corporativo',
			isActive: true,
			compatibleOsFamilies: ['windows-11', 'windows-10', 'windows-11']
		})

		expect(software.compatibleOsFamiliesValue).toEqual(['windows-11', 'windows-10'])
		expect(software.versionValue).toBe(0)
		expect(software.pullDomainEvents()[0]).toBeInstanceOf(SoftwareCreatedDomainEvent)
	})

	it('should reject invalid officialUrl and non-calendar dates in SoftwareLicense', () => {
		expect(() =>
			Software.create({
				name: 'App Test',
				publisher: 'Vendor',
				softwareType: SoftwareTypeEnum.UTILITY,
				licenseModel: SoftwareLicenseModelEnum.FREEWARE,
				approvalStatus: SoftwareApprovalStatusEnum.APPROVED,
				officialUrl: 'ftp://invalid-scheme.local',
				description: null,
				isActive: true
			})
		).toThrow(InvalidArgumentError)

		expect(() =>
			SoftwareLicense.create({
				softwareId: randomUUID(),
				licenseKey: 'KEY-123',
				contractCode: 'CTR-01',
				totalSeats: 10,
				purchaseDate: '2026-02-30',
				expirationDate: '2027-01-01',
				status: SoftwareLicenseStatusEnum.ACTIVE,
				notes: null
			})
		).toThrow(InvalidArgumentError)

		expect(() =>
			SoftwareLicense.create({
				softwareId: randomUUID(),
				licenseKey: 'KEY-123',
				contractCode: 'CTR-01',
				totalSeats: 10,
				purchaseDate: '2026-06-01',
				expirationDate: '2026-05-01',
				status: SoftwareLicenseStatusEnum.ACTIVE,
				notes: null
			})
		).toThrow(InvalidArgumentError)
	})

	it('should enforce SoftwareLicense seat quota, active status, and expiration date', () => {
		const license = SoftwareLicense.create({
			softwareId: randomUUID(),
			licenseKey: 'KEY-XYZ',
			contractCode: 'CTR-2026',
			totalSeats: 5,
			purchaseDate: '2026-01-01',
			expirationDate: '2027-12-31',
			status: SoftwareLicenseStatusEnum.ACTIVE,
			notes: null
		})

		expect(() => license.ensureCanBeAssigned(4, new Date('2026-12-20T00:00:00Z'))).not.toThrow()
		expect(() => license.ensureCanBeAssigned(5, new Date('2026-12-20T00:00:00Z'))).toThrow(InvalidArgumentError)
		expect(() => license.ensureCanBeAssigned(0, new Date('2028-01-01T00:00:00Z'))).toThrow(InvalidArgumentError)
	})

	it('should require at least deviceId or employeeId in SoftwareAssignment and record assign/unassign events', () => {
		expect(() =>
			SoftwareAssignment.create({
				softwareId: randomUUID(),
				softwareLicenseId: null,
				deviceId: null,
				employeeId: null,
				assignedByUserId: randomUUID(),
				installedVersion: '7.2',
				status: SoftwareAssignmentStatusEnum.ACTIVE,
				notes: null
			})
		).toThrow(InvalidArgumentError)

		const assignment = SoftwareAssignment.create({
			softwareId: randomUUID(),
			softwareLicenseId: null,
			deviceId: randomUUID(),
			employeeId: null,
			assignedByUserId: randomUUID(),
			installedVersion: '7.2',
			status: SoftwareAssignmentStatusEnum.ACTIVE,
			notes: null
		})
		expect(assignment.pullDomainEvents()[0]).toBeInstanceOf(SoftwareAssignedDomainEvent)

		assignment.unassign(SoftwareAssignmentStatusEnum.UNINSTALLED, 'Equipo formateado')
		expect(assignment.statusValue).toBe(SoftwareAssignmentStatusEnum.UNINSTALLED)
		expect(assignment.unassignedAtValue).toBeInstanceOf(Date)
		expect(assignment.pullDomainEvents()[0]).toBeInstanceOf(SoftwareUnassignedDomainEvent)

		expect(() => assignment.unassign()).toThrow(InvalidArgumentError)
	})
})

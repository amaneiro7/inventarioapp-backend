import { randomUUID } from 'node:crypto'
import { OperatingSystemCreator } from '../../../src/Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemCreator'
import { OperatingSystemUpdater } from '../../../src/Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemUpdater'
import { OperatingSystemRemover } from '../../../src/Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemRemover'
import {
	OperatingSystemCreatedDomainEvent,
	OperatingSystemRemovedDomainEvent,
	OperatingSystemUpdatedDomainEvent
} from '../../../src/Contexts/Features/OperatingSystem/OperatingSystem/domain/event/OperatingSystemDomainEvents'
import { SoftwareLicenseUpdater } from '../../../src/Contexts/Software/SoftwareLicense/application/SoftwareLicenseUpdater'
import { SoftwareLicenseStatusEnum } from '../../../src/Contexts/Software/SoftwareLicense/domain/entity/SoftwareLicense.dto'
import { SoftwareLicenseUpdatedDomainEvent } from '../../../src/Contexts/Software/SoftwareLicense/domain/event/SoftwareLicenseEvents'
import { CreateHistoryOnAuditedDomainEvents } from '../../../src/Contexts/History/application/CreateHistoryOnAuditedDomainEvents'
import { type HistoryCreator } from '../../../src/Contexts/History/application/HistoryCreator'
import { historyEntityTypes } from '../../../src/Contexts/History/domain/valueObject/HistoryEntityType'
import { DomainEventDeserializer } from '../../../src/Contexts/Shared/infrastructure/event/DomainEventDeserializer'
import { DomainEventJsonSerializer } from '../../../src/Contexts/Shared/infrastructure/event/DomainEventjsonSerializer'
import { DomainEventSubscribers } from '../../../src/Contexts/Shared/infrastructure/event/DomainEventSubscribers'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'

describe('OperatingSystem & SoftwareLicense Detailed Domain Audit Events', () => {
	it('OperatingSystemCreator, Updater and Remover should publish domain events handled by CreateHistoryOnAuditedDomainEvents', async () => {
		const publishedEvents: unknown[] = []
		const eventBus = {
			publish: jest.fn(async (events: unknown[]) => {
				publishedEvents.push(...events)
			})
		} as unknown as EventBus

		const operatingSystemRepository = {
			getNextId: jest.fn().mockResolvedValue('38'),
			findById: jest.fn().mockResolvedValue({
				id: '38',
				name: 'Windows 11 24H2',
				version: '24H2',
				buildNumber: '26100',
				operatingSystemFamilyId: 'windows-11'
			}),
			findByName: jest.fn().mockResolvedValue(null),
			findByVersion: jest.fn().mockResolvedValue(null),
			findByBuildNumber: jest.fn().mockResolvedValue(null),
			hasActiveReferences: jest.fn().mockResolvedValue(false),
			save: jest.fn().mockResolvedValue(undefined),
			remove: jest.fn().mockResolvedValue(undefined)
		}
		const operatingSystemFamilyRepository = {
			findById: jest.fn().mockResolvedValue({ id: 'windows-11', name: 'Windows 11' }),
			findByIds: jest.fn().mockResolvedValue([{ id: 'windows-11', name: 'Windows 11' }])
		}

		const creator = new OperatingSystemCreator({
			operatingSystemRepository: operatingSystemRepository as never,
			operatingSystemFamilyRepository: operatingSystemFamilyRepository as never,
			eventBus
		})
		await creator.run({
			name: 'Windows 11 24H2',
			version: '24H2',
			buildNumber: '26100',
			operatingSystemFamilyId: 'windows-11'
		})

		const updater = new OperatingSystemUpdater({
			operatingSystemRepository: operatingSystemRepository as never,
			operatingSystemFamilyRepository: operatingSystemFamilyRepository as never,
			eventBus
		})
		await updater.run({ id: '38', params: { buildNumber: '26100.1' } })

		const remover = new OperatingSystemRemover({
			operatingSystemRepository: operatingSystemRepository as never,
			eventBus
		})
		await remover.run({ id: '38' })

		expect(publishedEvents).toHaveLength(3)
		expect(publishedEvents[0]).toBeInstanceOf(OperatingSystemCreatedDomainEvent)
		expect(publishedEvents[1]).toBeInstanceOf(OperatingSystemUpdatedDomainEvent)
		expect(publishedEvents[2]).toBeInstanceOf(OperatingSystemRemovedDomainEvent)

		const historyCreator = { run: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<HistoryCreator>
		const subscriber = new CreateHistoryOnAuditedDomainEvents({ historyCreator })
		const deserializer = DomainEventDeserializer.configure(new DomainEventSubscribers([subscriber]))

		for (const evt of publishedEvents) {
			const restored = deserializer.deserialize(DomainEventJsonSerializer.serialize(evt as never))
			await subscriber.on(restored)
		}

		expect(historyCreator.run).toHaveBeenCalledTimes(3)
		expect(historyCreator.run).toHaveBeenNthCalledWith(
			2,
			expect.objectContaining({
				entityType: historyEntityTypes.OPERATING_SYSTEM,
				entityId: '38',
				action: 'UPDATE',
				oldData: { buildNumber: '26100' },
				newData: { buildNumber: '26100.1' }
			})
		)
	})

	it('SoftwareLicenseUpdater should emit granular field changes in SoftwareLicenseUpdatedDomainEvent for History', async () => {
		const licenseId = randomUUID()
		const softwareId = randomUUID()
		const stored = {
			id: licenseId,
			softwareId,
			licenseKey: 'OLD-KEY',
			contractCode: 'CTR-01',
			totalSeats: 10,
			purchaseDate: '2026-01-01',
			expirationDate: '2027-01-01',
			status: SoftwareLicenseStatusEnum.ACTIVE,
			notes: null,
			version: 0
		}
		const eventBus = { publish: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<EventBus>
		const updater = new SoftwareLicenseUpdater({
			softwareLicenseRepository: {
				findById: jest.fn().mockResolvedValue(stored),
				countActiveAssignments: jest.fn().mockResolvedValue(5),
				save: jest.fn().mockResolvedValue(undefined)
			} as never,
			eventBus
		})

		await updater.run({
			id: licenseId,
			params: {
				totalSeats: 20,
				status: SoftwareLicenseStatusEnum.REVOKED
			}
		})

		const publishedEvent = eventBus.publish.mock.calls[0][0][0] as SoftwareLicenseUpdatedDomainEvent
		expect(publishedEvent).toBeInstanceOf(SoftwareLicenseUpdatedDomainEvent)
		expect(publishedEvent.changes).toEqual([
			{ field: 'totalSeats', oldValue: 10, newValue: 20 },
			{ field: 'status', oldValue: SoftwareLicenseStatusEnum.ACTIVE, newValue: SoftwareLicenseStatusEnum.REVOKED }
		])

		const historyCreator = { run: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<HistoryCreator>
		const subscriber = new CreateHistoryOnAuditedDomainEvents({ historyCreator })
		await subscriber.on(publishedEvent)

		expect(historyCreator.run).toHaveBeenCalledWith(
			expect.objectContaining({
				entityType: historyEntityTypes.SOFTWARE_LICENSE,
				entityId: licenseId,
				action: 'UPDATE',
				oldData: { totalSeats: 10, status: SoftwareLicenseStatusEnum.ACTIVE },
				newData: { totalSeats: 20, status: SoftwareLicenseStatusEnum.REVOKED }
			})
		)
	})
})

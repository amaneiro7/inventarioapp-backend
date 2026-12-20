import { randomUUID } from 'node:crypto'
import { AccessPolicyCreatedDomainEvent } from '../../../src/Contexts/AccessControl/AccessPolicy/domain/event/AccessPolicyCreatedDomainEvent'
import { PermissionGroupRemovedDomainEvent } from '../../../src/Contexts/AccessControl/PermissionGroup/domain/event/PermissionGroupRemovedDomainEvent'
import { EmployeeUpdatedDomainEvent } from '../../../src/Contexts/employee/Employee/domain/event/EmployeeUpdatedDomainEvent'
import { CreateHistoryOnAuditedDomainEvents } from '../../../src/Contexts/History/application/CreateHistoryOnAuditedDomainEvents'
import { type HistoryCreator } from '../../../src/Contexts/History/application/HistoryCreator'
import { History } from '../../../src/Contexts/History/domain/entity/History'
import { historyEntityTypes } from '../../../src/Contexts/History/domain/valueObject/HistoryEntityType'
import { KnownErrorVerifiedDomainEvent } from '../../../src/Contexts/KnowledgeBase/KnownError/domain/event/KnownErrorVerifiedDomainEvent'
import { ManualPublishedDomainEvent } from '../../../src/Contexts/KnowledgeBase/Manual/domain/event/ManualPublishedDomainEvent'
import { RequestUserContext } from '../../../src/Contexts/Shared/infrastructure/context/RequestUserContext'
import { DomainEventDeserializer } from '../../../src/Contexts/Shared/infrastructure/event/DomainEventDeserializer'
import { DomainEventJsonSerializer } from '../../../src/Contexts/Shared/infrastructure/event/DomainEventjsonSerializer'
import { DomainEventSubscribers } from '../../../src/Contexts/Shared/infrastructure/event/DomainEventSubscribers'
import { InMemoryEventBus } from '../../../src/Contexts/Shared/infrastructure/event/inMemoryEventBus'
import { ShipmentStatusChangedDomainEvent } from '../../../src/Contexts/Shipment/Shipment/domain/event/ShipmentStatusChangedDomainEvent'
import { SoftwareUpdatedDomainEvent } from '../../../src/Contexts/Software/Software/domain/event/SoftwareUpdatedDomainEvent'
import { SoftwareAssignedDomainEvent } from '../../../src/Contexts/Software/SoftwareAssignment/domain/event/SoftwareAssignmentEvents'
import { UserAccountLockedDomainEvent } from '../../../src/Contexts/User/user/domain/event/UserAccountLockedDomainEvent'

describe('Polymorphic History & Domain Event Audit', () => {
	it('should create legacy DEVICE history by default and support polymorphic non-device history', () => {
		const deviceId = randomUUID()
		const userId = randomUUID()

		const deviceHistory = History.create({
			deviceId,
			userId,
			employeeId: null,
			action: 'CREATE',
			oldData: {},
			newData: { serial: 'SN-123' },
			createdAt: new Date()
		})
		expect(deviceHistory.entityTypeValue).toBe(historyEntityTypes.DEVICE)
		expect(deviceHistory.entityIdValue).toBe(deviceId)
		expect(deviceHistory.deviceValue).toBe(deviceId)

		const policyId = randomUUID()
		const policyHistory = History.create({
			entityType: historyEntityTypes.ACCESS_POLICY,
			entityId: policyId,
			userId: null,
			employeeId: null,
			action: 'UPDATE',
			oldData: { priority: 1 },
			newData: { priority: 5 },
			createdAt: new Date()
		})
		expect(policyHistory.entityTypeValue).toBe(historyEntityTypes.ACCESS_POLICY)
		expect(policyHistory.entityIdValue).toBe(policyId)
		expect(policyHistory.deviceValue).toBeNull()
		expect(policyHistory.userValue).toBeNull()
	})

	it('should preserve userId through DomainEventJsonSerializer and DomainEventDeserializer', () => {
		const historyCreator = { run: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<HistoryCreator>
		const subscriber = new CreateHistoryOnAuditedDomainEvents({ historyCreator })
		const deserializer = DomainEventDeserializer.configure(new DomainEventSubscribers([subscriber]))

		const userId = randomUUID()
		const event = new SoftwareAssignedDomainEvent({
			aggregateId: randomUUID(),
			softwareId: randomUUID(),
			deviceId: randomUUID(),
			employeeId: randomUUID()
		})
		event.userId = userId

		const raw = DomainEventJsonSerializer.serialize(event)
		const restored = deserializer.deserialize(raw)

		expect(restored).toBeInstanceOf(SoftwareAssignedDomainEvent)
		expect(restored.userId).toBe(userId)
	})

	it('should auto-stamp RequestUserContext userId on InMemoryEventBus and record audited domain events', async () => {
		const historyCreator = { run: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<HistoryCreator>
		const subscriber = new CreateHistoryOnAuditedDomainEvents({ historyCreator })
		const eventBus = new InMemoryEventBus()
		await eventBus.addSubscribers(new DomainEventSubscribers([subscriber]))

		const actorUserId = randomUUID()
		const employeeId = randomUUID()
		const manualId = randomUUID()
		const knownErrorId = randomUUID()
		const verifierId = randomUUID()
		const softwareId = randomUUID()
		const shipmentId = randomUUID()
		const policyId = randomUUID()
		const groupId = randomUUID()
		const targetUserId = randomUUID()

		await RequestUserContext.run(actorUserId, async () => {
			await eventBus.publish([
				new EmployeeUpdatedDomainEvent({
					aggregateId: employeeId,
					changes: [{ field: 'cargoId', oldValue: 'old-cargo', newValue: 'new-cargo' }]
				}),
				new SoftwareUpdatedDomainEvent({
					aggregateId: softwareId,
					changes: [{ field: 'approvalStatus', oldValue: 'RESTRICTED', newValue: 'APPROVED' }]
				}),
				new ManualPublishedDomainEvent({
					aggregateId: manualId,
					slug: 'manual-red',
					documentVersion: '1.0',
					updatedByUserId: actorUserId
				}),
				new KnownErrorVerifiedDomainEvent({
					aggregateId: knownErrorId,
					code: 'KE-001',
					status: 'ACTIVE',
					verifiedByUserId: verifierId
				}),
				new ShipmentStatusChangedDomainEvent({
					aggregateId: shipmentId,
					oldStatus: 'PENDING',
					newStatus: 'IN_TRANSIT'
				}),
				new AccessPolicyCreatedDomainEvent({
					aggregateId: policyId,
					body: { accessPolicyId: policyId, name: 'Redes' }
				}),
				new PermissionGroupRemovedDomainEvent({
					aggregateId: groupId,
					body: { name: 'Obsoleto' }
				}),
				new UserAccountLockedDomainEvent({
					aggregateId: targetUserId,
					lockoutUntil: new Date('2026-12-21T00:00:00.000Z')
				})
			])
		})

		expect(historyCreator.run).toHaveBeenCalledTimes(8)
		expect(historyCreator.run).toHaveBeenCalledWith(
			expect.objectContaining({
				entityType: historyEntityTypes.EMPLOYEE,
				entityId: employeeId,
				employeeId,
				userId: actorUserId,
				action: 'UPDATE',
				oldData: { cargoId: 'old-cargo' },
				newData: { cargoId: 'new-cargo' }
			})
		)
		expect(historyCreator.run).toHaveBeenCalledWith(
			expect.objectContaining({
				entityType: historyEntityTypes.KNOWN_ERROR,
				entityId: knownErrorId,
				userId: actorUserId,
				action: 'UPDATE'
			})
		)
		expect(historyCreator.run).toHaveBeenCalledWith(
			expect.objectContaining({
				entityType: historyEntityTypes.PERMISSION_GROUP,
				entityId: groupId,
				action: 'DELETE',
				oldData: { name: 'Obsoleto' },
				newData: {}
			})
		)
	})

	it('should register valid fromPrimitives on every subscribed audited event class', () => {
		const historyCreator = { run: jest.fn() } as unknown as jest.Mocked<HistoryCreator>
		const subscriber = new CreateHistoryOnAuditedDomainEvents({ historyCreator })
		const deserializer = DomainEventDeserializer.configure(new DomainEventSubscribers([subscriber]))

		expect(subscriber.subscribedTo().length).toBeGreaterThan(25)
		for (const eventClass of subscriber.subscribedTo()) {
			expect(typeof eventClass.fromPrimitives).toBe('function')
			expect(deserializer.has(eventClass.EVENT_NAME)).toBe(true)
		}
	})
})

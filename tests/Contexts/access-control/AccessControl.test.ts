import { randomUUID } from 'node:crypto'
import { Permission } from '../../../src/Contexts/AccessControl/Permission/domain/entity/Permission'
import { PermissionGroup } from '../../../src/Contexts/AccessControl/PermissionGroup/domain/entity/PermissionGroup'
import { AccessPolicy } from '../../../src/Contexts/AccessControl/AccessPolicy/domain/entity/AccessPolicy'
import { PermissionId } from '../../../src/Contexts/AccessControl/Permission/domain/valueObject/PermissionId'
import { PermissionGroupId } from '../../../src/Contexts/AccessControl/PermissionGroup/domain/valueObject/PermissionGroupId'
import { PermissionCreatedDomainEvent } from '../../../src/Contexts/AccessControl/Permission/domain/event/PermissionCreatedDomainEvent'
import { PermissionRemovedDomainEvent } from '../../../src/Contexts/AccessControl/Permission/domain/event/PermissionRemovedDomainEvent'
import { PermissionAssignedToPermissionGroupDomainEvent } from '../../../src/Contexts/AccessControl/PermissionGroup/domain/event/PermissionAssignedToPermissionGroupDomainEvent'
import { PermissionRevokedFromPermissionGroupDomainEvent } from '../../../src/Contexts/AccessControl/PermissionGroup/domain/event/PermissionRevokedFromPermissionGroupDomainEvent'
import { AccessPolicyCreatedDomainEvent } from '../../../src/Contexts/AccessControl/AccessPolicy/domain/event/AccessPolicyCreatedDomainEvent'

describe('AccessControl Domain (Permission, PermissionGroup, AccessPolicy)', () => {
	describe('Permission', () => {
		it('should create, roundtrip, and emit created/removed events', () => {
			const permission = Permission.create({
				name: 'devices.create',
				description: 'Permite crear dispositivos'
			})

			expect(permission.nameValue).toBe('devices.create')
			const createdEvents = permission.pullDomainEvents()
			expect(createdEvents).toHaveLength(1)
			expect(createdEvents[0]).toBeInstanceOf(PermissionCreatedDomainEvent)

			const restored = Permission.fromPrimitives(permission.toPrimitives())
			expect(restored.toPrimitives()).toEqual(permission.toPrimitives())

			restored.remove()
			const removedEvents = restored.pullDomainEvents()
			expect(removedEvents).toHaveLength(1)
			expect(removedEvents[0]).toBeInstanceOf(PermissionRemovedDomainEvent)
		})
	})

	describe('PermissionGroup', () => {
		it('should create, assign without duplicates, and revoke permissions', () => {
			const p1 = randomUUID()
			const p2 = randomUUID()
			const group = PermissionGroup.create({
				name: 'Soporte Nivel 1',
				description: 'Grupo base de soporte',
				permissions: [p1]
			})
			group.pullDomainEvents()

			group.assignPermission(new PermissionId(p1)) // duplicado: no emite evento
			group.assignPermission(new PermissionId(p2))
			expect(group.permissionsValue).toEqual([p1, p2])

			group.revokePermission(new PermissionId(p1))
			expect(group.permissionsValue).toEqual([p2])

			const events = group.pullDomainEvents()
			expect(events.some(e => e instanceof PermissionAssignedToPermissionGroupDomainEvent)).toBe(true)
			expect(events.some(e => e instanceof PermissionRevokedFromPermissionGroupDomainEvent)).toBe(true)
		})
	})

	describe('AccessPolicy', () => {
		it('should create policy, evaluate employee matches, and prevent duplicate group assignment', () => {
			const cargoId = randomUUID()
			const unidadId = randomUUID()
			const groupId1 = randomUUID()
			const groupId2 = randomUUID()

			const policy = AccessPolicy.create({
				name: 'Política Soporte TI',
				roleId: 2,
				cargoId,
				unidadId,
				permissionGroupIds: [groupId1],
				priority: 10
			})

			expect(policy.pullDomainEvents()[0]).toBeInstanceOf(AccessPolicyCreatedDomainEvent)

			expect(policy.matches({ roleId: 2, cargoId, unidadId })).toBe(true)
			expect(policy.matches({ roleId: 1, cargoId, unidadId })).toBe(false)
			expect(policy.matches({ roleId: 2, cargoId: randomUUID(), unidadId })).toBe(false)

			policy.assignPermissionGroup(new PermissionGroupId(groupId1))
			policy.assignPermissionGroup(new PermissionGroupId(groupId2))
			expect(policy.permissionGroupValue).toEqual([groupId1, groupId2])
		})
	})
})

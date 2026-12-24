import { ForbiddenError } from '../../Shared/domain/errors/ForbiddenError'
import { type DeviceDto } from '../../Device/Device/domain/dto/Device.dto'
import { type User } from '../../User/user/domain/entity/User.dto'
import { type TodoCurrentUser } from '../domain/entity/Todo.dto'

export const MAX_BULK_TODO_ITEMS = 300

export function resolveEffectiveUnidadScope(user: TodoCurrentUser): string[] {
	if (user.accessibleUnidadIds && user.accessibleUnidadIds.length > 0) {
		return user.accessibleUnidadIds
	}
	return user.unidadId ? [user.unidadId] : []
}

export function assertUnidadInUserScope(
	unidadId: string | null | undefined,
	currentUser: TodoCurrentUser,
	errorMessage = 'No puedes operar sobre una unidad fuera de tu alcance jerárquico directo.'
): void {
	if (currentUser.isAdmin || currentUser.canManageCrossUnit || !unidadId) {
		return
	}
	const scope = resolveEffectiveUnidadScope(currentUser)
	if (!scope.includes(unidadId)) {
		throw new ForbiddenError(errorMessage)
	}
}

export function assertAssigneeInUserScope(
	assignee: User,
	currentUser: TodoCurrentUser,
	explicitUnidadId?: string | null
): void {
	if (currentUser.isAdmin || currentUser.canManageCrossUnit || assignee.id === currentUser.userId) {
		return
	}
	const scope = resolveEffectiveUnidadScope(currentUser)
	const assigneeUnidadId = explicitUnidadId ?? assignee.employee?.unidadId ?? null
	if (!assigneeUnidadId || !scope.includes(assigneeUnidadId)) {
		throw new ForbiddenError(
			'Solo puedes asignar tareas a usuarios que pertenezcan a tu estructura jerárquica directa.'
		)
	}
}

export function assertDeviceAllowedForUser(device: DeviceDto, currentUser: TodoCurrentUser): void {
	if (
		currentUser.isAdmin ||
		currentUser.allowedCategoryIds === undefined ||
		currentUser.allowedCategoryIds === null
	) {
		return
	}
	if (!currentUser.allowedCategoryIds.includes(device.categoryId)) {
		throw new ForbiddenError(
			`No tienes acceso a la categoría del dispositivo '${device.serial ?? device.id}' según tu política de acceso.`
		)
	}
}

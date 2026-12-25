import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type UserAuthorizationService } from '../../../AccessControl/AccessPolicy/application/UserAuthorizationService'
import { ApiError, InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import httpStatus from '../../../Shared/infrastructure/utils/http-status'
import { DeviceDoesNotExistError } from '../domain/errors/DeviceDoesNotExistError'
import { DeviceId } from '../domain/valueObject/DeviceId'
import { type DeviceRepository } from '../domain/repository/DeviceRepository'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { Device } from '../domain/entity/Device'

/**
 * @description Use case for removing a Device entity from the system.
 */
export class DeviceRemover {
	private readonly deviceRepository: DeviceRepository
	private readonly eventBus: EventBus
	private readonly userAuthorizationService?: UserAuthorizationService

	constructor({
		deviceRepository,
		eventBus,
		userAuthorizationService
	}: {
		deviceRepository: DeviceRepository
		eventBus: EventBus
		userAuthorizationService?: UserAuthorizationService
	}) {
		this.deviceRepository = deviceRepository
		this.eventBus = eventBus
		this.userAuthorizationService = userAuthorizationService
	}

	/**
	 * @description Executes the device removal process.
	 * @param {{ id: string; user?: JwtPayloadUser }} params The parameters for removing the device.
	 * @returns {Promise<void>} A promise that resolves when the device is successfully removed.
	 * @throws {DeviceDoesNotExistError} If no device with the provided ID is found.
	 */
	async run({ id, user }: { id: string; user?: JwtPayloadUser }): Promise<void> {
		if (!user?.sub) {
			throw new InvalidArgumentError('User is required to perform this action.')
		}
		const deviceId = new DeviceId(id).value

		const device = await this.deviceRepository.findById(deviceId)
		if (!device) {
			throw new DeviceDoesNotExistError(id)
		}

		await this.userAuthorizationService?.ensureCategoryAccess(user, device.categoryId)

		if (this.deviceRepository.countDependencies) {
			const { peripherals, softwareAssignments, todos } = await this.deviceRepository.countDependencies(deviceId)
			if (peripherals > 0) {
				throw new ApiError(
					httpStatus[409].statusCode,
					`No se puede eliminar el dispositivo porque tiene ${peripherals} periférico(s) vinculado(s). Desvincule los periféricos primero.`
				)
			}
			if (softwareAssignments > 0) {
				throw new ApiError(
					httpStatus[409].statusCode,
					`No se puede eliminar el dispositivo porque tiene ${softwareAssignments} asignación(es) de software activa(s). Desasigne el software primero.`
				)
			}
			if (todos > 0) {
				throw new ApiError(
					httpStatus[409].statusCode,
					`No se puede eliminar el dispositivo porque tiene ${todos} tarea(s) To-Do vinculada(s).`
				)
			}
		}

		const deviceEntity = Device.fromPrimitives(device)
		deviceEntity.delete()

		await this.deviceRepository.remove(deviceEntity.idValue)
		const events = deviceEntity.pullDomainEvents()
		events.forEach(event => Object.assign(event, { userId: user.sub }))
		await this.eventBus.publish(events)
	}
}

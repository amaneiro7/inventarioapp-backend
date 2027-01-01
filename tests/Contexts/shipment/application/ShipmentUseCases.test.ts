import { randomUUID } from 'node:crypto'
import { ShipmentCreator } from '../../../../src/Contexts/Shipment/Shipment/application/ShipmentCreator'
import { ShipmentUpdater } from '../../../../src/Contexts/Shipment/Shipment/application/ShipmentUpdater'
import { StatusEnum } from '../../../../src/Contexts/Shipment/Shipment/domain/valueObject/ShipmentStatus'
import { ReasonEnum } from '../../../../src/Contexts/Shipment/Shipment/domain/valueObject/ShipmentReason'
import { ShipmentDoesNotExistError } from '../../../../src/Contexts/Shipment/Shipment/domain/errors/ShipmentDoesNotExistError'
import { DeviceDoesNotExistError } from '../../../../src/Contexts/Device/Device/domain/errors/DeviceDoesNotExistError'
import { InvalidArgumentError } from '../../../../src/Contexts/Shared/domain/errors/ApiError'
import { ShipmentMother } from '../__mothers__/ShipmentMother'
import { DeviceMother } from '../__mothers__/DeviceMother'
import { type ShipmentRepository } from '../../../../src/Contexts/Shipment/Shipment/domain/repository/ShipmentRepository'
import { type SiteRepository } from '../../../../src/Contexts/Location/Site/domain/repository/SiteRepository'
import { type EmployeeRepository } from '../../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type UserRepository } from '../../../../src/Contexts/User/user/domain/Repository/UserRepository'
import { type DeviceRepository } from '../../../../src/Contexts/Device/Device/domain/repository/DeviceRepository'
import { type EventBus } from '../../../../src/Contexts/Shared/domain/event/EventBus'
import { type JwtPayloadUser } from '../../../../src/Contexts/Auth/domain/service/GenerateToken'

describe('Shipment Application Use Cases', () => {
	let shipmentRepository: jest.Mocked<ShipmentRepository>
	let siteRepository: jest.Mocked<SiteRepository>
	let employeeRepository: jest.Mocked<EmployeeRepository>
	let userRepository: jest.Mocked<UserRepository>
	let deviceRepository: jest.Mocked<DeviceRepository>
	let eventBus: jest.Mocked<EventBus>

	const validUser: JwtPayloadUser = {
		sub: randomUUID(),
		email: 'ops@bnc.com',
		roleId: '1',
		cargoId: randomUUID(),
		departamentoId: randomUUID(),
		directivaId: randomUUID(),
		employeeId: randomUUID(),
		vicepresidenciaEjecutivaId: randomUUID(),
		vicepresidenciaId: randomUUID(),
		unidadId: null,
		passwordChangeAt: null,
		passwordNeverExpires: false,
		iat: 0,
		iss: 'SoporteTecnicoBNC'
	}

	beforeEach(() => {
		shipmentRepository = {
			save: jest.fn(),
			findById: jest.fn(),
			findLast: jest.fn().mockResolvedValue(null)
		} as unknown as jest.Mocked<ShipmentRepository>
		siteRepository = {
			findById: jest.fn().mockImplementation(async (id: string) => ({ id }))
		} as unknown as jest.Mocked<SiteRepository>
		employeeRepository = {
			findById: jest.fn().mockImplementation(async (id: string) => ({ id }))
		} as unknown as jest.Mocked<EmployeeRepository>
		userRepository = {
			findById: jest.fn().mockResolvedValue({ id: validUser.sub })
		} as unknown as jest.Mocked<UserRepository>
		deviceRepository = {
			findById: jest.fn().mockImplementation(async (id: string) => DeviceMother.computer(id))
		} as unknown as jest.Mocked<DeviceRepository>
		eventBus = { publish: jest.fn(), addSubscribers: jest.fn() } as unknown as jest.Mocked<EventBus>
	})

	describe('ShipmentCreator', () => {
		it('should create a shipment incrementing last code and deduplicating deviceIds', async () => {
			const creator = new ShipmentCreator({
				shipmentRepository,
				siteRepository,
				employeeRepository,
				userRepository,
				deviceRepository,
				eventBus
			})

			const currentYear = new Date().getFullYear()
			shipmentRepository.findLast.mockResolvedValue(
				ShipmentMother.fromPrimitives({ shipmentCode: `ENV-${currentYear}-00009` })
			)
			const devId = randomUUID()

			await creator.run({
				params: {
					origin: randomUUID(),
					destination: randomUUID(),
					shipmentDate: new Date(),
					deliveryDate: null,
					sentBy: validUser.sub,
					receivedBy: randomUUID(),
					trackingNumber: null,
					observation: 'Envío de prueba',
					status: StatusEnum.PENDING,
					reason: ReasonEnum.TRANSFER,
					deviceIds: [devId, devId],
					shipmentDevices: []
				},
				user: validUser
			})

			expect(deviceRepository.findById).toHaveBeenCalledTimes(1)
			expect(shipmentRepository.save).toHaveBeenCalledTimes(1)
			const savedShipment = shipmentRepository.save.mock.calls[0][0]
			expect(savedShipment.shipmentCodeValue).toBe(`ENV-${currentYear}-00010`)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
		})

		it('should reject creation if any device does not exist', async () => {
			const creator = new ShipmentCreator({
				shipmentRepository,
				siteRepository,
				employeeRepository,
				userRepository,
				deviceRepository,
				eventBus
			})
			deviceRepository.findById.mockResolvedValue(null)

			await expect(
				creator.run({
					params: {
						origin: randomUUID(),
						destination: randomUUID(),
						shipmentDate: new Date(),
						deliveryDate: null,
						sentBy: validUser.sub,
						receivedBy: null,
						trackingNumber: null,
						observation: 'Con dispositivo faltante',
						status: StatusEnum.PENDING,
						reason: ReasonEnum.TRANSFER,
						deviceIds: [randomUUID()],
						shipmentDevices: []
					},
					user: validUser
				})
			).rejects.toThrow(DeviceDoesNotExistError)
			expect(shipmentRepository.save).not.toHaveBeenCalled()
		})
	})

	describe('ShipmentUpdater', () => {
		it('should throw ShipmentDoesNotExistError when shipment does not exist', async () => {
			const updater = new ShipmentUpdater({
				shipmentRepository,
				siteRepository,
				employeeRepository,
				eventBus
			})
			shipmentRepository.findById.mockResolvedValue(null)

			await expect(updater.run({ id: randomUUID(), params: {} })).rejects.toThrow(ShipmentDoesNotExistError)
		})

		it('should require deliveryDate and receivedBy when transitioning to DELIVERED', async () => {
			const updater = new ShipmentUpdater({
				shipmentRepository,
				siteRepository,
				employeeRepository,
				eventBus
			})
			const dto = ShipmentMother.fromPrimitives({ status: StatusEnum.IN_TRANSIT })
			shipmentRepository.findById.mockResolvedValue(dto)

			await expect(updater.run({ id: dto.id, params: { status: StatusEnum.DELIVERED } })).rejects.toThrow(
				InvalidArgumentError
			)
		})

		it('should deliver shipment and publish events when deliveryDate and receivedBy are provided', async () => {
			const updater = new ShipmentUpdater({
				shipmentRepository,
				siteRepository,
				employeeRepository,
				eventBus
			})
			const dto = ShipmentMother.fromPrimitives({
				status: StatusEnum.IN_TRANSIT,
				shipmentDate: new Date(Date.now() - 5000)
			})
			shipmentRepository.findById.mockResolvedValue(dto)

			await updater.run({
				id: dto.id,
				params: {
					status: StatusEnum.DELIVERED,
					deliveryDate: new Date(),
					receivedBy: randomUUID()
				}
			})

			expect(shipmentRepository.save).toHaveBeenCalledTimes(1)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
		})
	})
})

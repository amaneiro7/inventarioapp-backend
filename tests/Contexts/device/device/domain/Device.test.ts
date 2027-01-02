import { randomUUID } from 'node:crypto'
import { Device } from '../../../../../src/Contexts/Device/Device/domain/entity/Device'
import { DeviceComputer } from '../../../../../src/Contexts/Device/Device/domain/entity/Computer'
import { DeviceHardDrive } from '../../../../../src/Contexts/Device/Device/domain/entity/HardDrive'
import { DevicePrinter } from '../../../../../src/Contexts/Device/Device/domain/entity/Printer'
import { DeviceConsistencyValidator } from '../../../../../src/Contexts/Device/Device/domain/service/DeviceConsistencyValidator'
import { DeviceCreatedDomainEvent } from '../../../../../src/Contexts/Device/Device/domain/event/DeviceCreatedDomainEvent'
import { DeviceUpdatedDomainEvent } from '../../../../../src/Contexts/Device/Device/domain/event/DeviceUpdatedDomainEvent'
import { DeviceRemovedDomainEvent } from '../../../../../src/Contexts/Device/Device/domain/event/DeviceRemovedDomainEvent'
import { CategoryValues } from '../../../../../src/Contexts/Category/Category/domain/CategoryOptions'
import { StatusOptions } from '../../../../../src/Contexts/Device/Status/domain/StatusOptions'
import { TypeOfSiteList } from '../../../../../src/Contexts/Location/TypeOfSite/domain/TypeOfSiteList'
import { InvalidArgumentError } from '../../../../../src/Contexts/Shared/domain/errors/ApiError'

const buildBasePrimitives = (overrides: Record<string, unknown> = {}) => ({
	id: randomUUID(),
	serial: 'SN-100',
	activo: 'ACT-100',
	statusId: StatusOptions.DISPONIBLE,
	categoryId: CategoryValues.MONITORES,
	brandId: randomUUID(),
	modelId: randomUUID(),
	employeeId: null as string | null,
	locationId: randomUUID() as string | null,
	observation: 'Observación inicial',
	stockNumber: null as string | null,
	parentDeviceId: null as string | null,
	...overrides
})

const buildComputerPrimitives = (overrides: Record<string, unknown> = {}) => ({
	...buildBasePrimitives({
		categoryId: CategoryValues.COMPUTADORAS,
		statusId: StatusOptions.INUSE,
		employeeId: randomUUID()
	}),
	computerName: 'BNC-PC-001',
	processorId: randomUUID(),
	memoryRam: [8, 8],
	memoryRamCapacity: 16,
	hardDriveCapacityId: randomUUID(),
	hardDriveTypeId: randomUUID(),
	operatingSystemId: randomUUID(),
	operatingSystemArqId: randomUUID(),
	macAddress: 'AA:BB:CC:DD:EE:FF',
	ipAddress: '192.168.10.25',
	...overrides
})

describe('Device Domain Entities & Consistency Validator', () => {
	const validator = new DeviceConsistencyValidator()

	describe('Device Entity', () => {
		it('should create a Device, normalize primitives and record DeviceCreatedDomainEvent', () => {
			const { id: _id, ...params } = buildBasePrimitives({ parentDeviceId: randomUUID() })
			const device = Device.create(params)

			expect(device.idValue).toBeDefined()
			expect(device.parentDeviceValue).toBe(params.parentDeviceId)
			expect(device.toPrimitives()).toEqual({
				id: device.idValue,
				...params
			})

			const events = device.pullDomainEvents()
			expect(events).toHaveLength(1)
			expect(events[0]).toBeInstanceOf(DeviceCreatedDomainEvent)
		})

		it('should reconstruct from primitives without recording creation events', () => {
			const primitives = buildBasePrimitives()
			const device = Device.fromPrimitives(primitives)

			expect(device.toPrimitives()).toEqual(primitives)
			expect(device.pullDomainEvents()).toHaveLength(0)
		})

		it('should record DeviceRemovedDomainEvent on delete()', () => {
			const device = Device.fromPrimitives(buildBasePrimitives())
			device.delete()

			const events = device.pullDomainEvents()
			expect(events).toHaveLength(1)
			expect(events[0]).toBeInstanceOf(DeviceRemovedDomainEvent)
		})

		it('should return only modified fields on update() and register DeviceUpdatedDomainEvent when instructed', () => {
			const parentId = randomUUID()
			const empId = randomUUID()
			const locId = randomUUID()
			const primitives = buildBasePrimitives({ locationId: locId })
			const device = Device.fromPrimitives(primitives)
			const oldSnapshot = structuredClone(device.toPrimitives())

			const changes = device.update(
				{
					serial: primitives.serial, // sin cambio
					statusId: StatusOptions.INUSE,
					employeeId: empId,
					parentDeviceId: parentId
				},
				{
					typeOfSite: TypeOfSiteList.AGENCIA,
					generic: false,
					parentDevice: {
						id: parentId,
						categoryId: CategoryValues.COMPUTADORAS,
						statusId: StatusOptions.INUSE,
						employeeId: empId,
						locationId: locId
					}
				},
				validator
			)

			expect(changes).toEqual(
				expect.arrayContaining([
					{ field: 'statusId', oldValue: StatusOptions.DISPONIBLE, newValue: StatusOptions.INUSE },
					{ field: 'employeeId', oldValue: null, newValue: empId },
					{ field: 'parentDeviceId', oldValue: null, newValue: parentId }
				])
			)
			expect(changes.find(c => c.field === 'serial')).toBeUndefined()

			device.registerUpdateEvent({
				changes,
				oldEntity: oldSnapshot,
				newEntity: device.toPrimitives()
			})
			const events = device.pullDomainEvents()
			expect(events).toHaveLength(1)
			expect(events[0]).toBeInstanceOf(DeviceUpdatedDomainEvent)
		})

		it('should throw InvalidArgumentError without recording domain events if validator rejects update()', () => {
			const device = Device.fromPrimitives(buildBasePrimitives())

			expect(() =>
				device.update(
					{
						serial: 'SN-NEW-999',
						statusId: StatusOptions.INALMACEN
					},
					{
						typeOfSite: TypeOfSiteList.AGENCIA, // incompatible con INALMACEN
						generic: false,
						parentDevice: null
					},
					validator
				)
			).toThrow(InvalidArgumentError)

			expect(device.pullDomainEvents()).toHaveLength(0)
		})
	})

	describe('Device Subclasses (Computer, HardDrive, Printer)', () => {
		it('should identify computer categories correctly', () => {
			expect(DeviceComputer.isComputerCategory({ categoryId: CategoryValues.COMPUTADORAS })).toBe(true)
			expect(DeviceComputer.isComputerCategory({ categoryId: CategoryValues.SERVIDORES })).toBe(true)
			expect(DeviceComputer.isComputerCategory({ categoryId: CategoryValues.LAPTOPS })).toBe(true)
			expect(DeviceComputer.isComputerCategory({ categoryId: CategoryValues.ALLINONE })).toBe(true)
			expect(DeviceComputer.isComputerCategory({ categoryId: CategoryValues.MONITORES })).toBe(false)
		})

		it('should create and update DeviceComputer calculating total RAM capacity', () => {
			const { id: _id, memoryRamCapacity: _cap, ...params } = buildComputerPrimitives()
			const computer = DeviceComputer.create(params)

			expect(computer.memoryRamCapacityValue).toBe(16)
			expect(computer.parentDeviceValue).toBeNull()

			const changes = computer.update(
				{ memoryRam: [16, 16], computerName: 'BNC-PC-002' },
				{ typeOfSite: TypeOfSiteList.TORRE, generic: false, parentDevice: null },
				validator
			)

			expect(changes).toEqual(
				expect.arrayContaining([
					{ field: 'memoryRam', oldValue: [8, 8], newValue: [16, 16] },
					{ field: 'computerName', oldValue: 'BNC-PC-001', newValue: 'BNC-PC-002' }
				])
			)
			expect(computer.memoryRamCapacityValue).toBe(32)
		})

		it('should roundtrip DeviceHardDrive and DevicePrinter primitives preserving parentDeviceId', () => {
			const hddCapId = randomUUID()
			const hddTypeId = randomUUID()
			const hardDrive = DeviceHardDrive.fromPrimitives({
				...buildBasePrimitives({ categoryId: CategoryValues.HARDDRIVE }),
				hardDrive: {
					health: 95,
					hardDriveCapacityId: hddCapId,
					hardDriveTypeId: hddTypeId
				}
			} as never)
			expect(DeviceHardDrive.isHardDriveCategory({ categoryId: CategoryValues.HARDDRIVE })).toBe(true)
			expect(hardDrive.toPrimitives().health).toBe(95)

			const printer = DevicePrinter.fromPrimitives({
				...buildBasePrimitives({ categoryId: CategoryValues.MFP }),
				printer: {
					ipAddress: '10.0.0.50'
				}
			} as never)
			expect(DevicePrinter.isPrinterCategory({ categoryId: CategoryValues.MFP })).toBe(true)
			expect(printer.ipAddressValue).toBe('10.0.0.50')
		})
	})

	describe('DeviceConsistencyValidator', () => {
		it('should reject assigning a device as parent of itself', () => {
			const id = randomUUID()
			const device = Device.fromPrimitives(
				buildBasePrimitives({
					id,
					statusId: StatusOptions.INUSE,
					parentDeviceId: id
				})
			)

			expect(() =>
				validator.validate({
					device,
					typeOfSite: TypeOfSiteList.AGENCIA,
					generic: true,
					parentDevice: { id, categoryId: CategoryValues.COMPUTADORAS, statusId: StatusOptions.INUSE }
				})
			).toThrow('Un dispositivo no puede ser padre de sí mismo.')
		})

		it('should reject a computer assigned as peripheral of another device', () => {
			const parentId = randomUUID()
			const { id: _id, ...compParams } = buildComputerPrimitives({ parentDeviceId: parentId })
			const computer = DeviceComputer.fromPrimitives({
				...compParams,
				id: randomUUID(),
				computer: {
					computerName: compParams.computerName,
					processorId: compParams.processorId,
					memoryRam: compParams.memoryRam,
					memoryRamCapacity: compParams.memoryRamCapacity,
					hardDriveCapacityId: compParams.hardDriveCapacityId,
					hardDriveTypeId: compParams.hardDriveTypeId,
					operatingSystemId: compParams.operatingSystemId,
					operatingSystemArqId: compParams.operatingSystemArqId,
					macAddress: compParams.macAddress,
					ipAddress: compParams.ipAddress
				}
			} as never)

			expect(() =>
				validator.validate({
					device: computer,
					typeOfSite: TypeOfSiteList.AGENCIA,
					generic: true,
					parentDevice: {
						id: parentId,
						categoryId: CategoryValues.COMPUTADORAS,
						statusId: StatusOptions.INUSE,
						employeeId: computer.employeeValue,
						locationId: computer.locationValue
					}
				})
			).toThrow('Una computadora no puede estar asignada como periférico de otro equipo.')
		})

		it('should reject a category that is not allowed as peripheral', () => {
			const parentId = randomUUID()
			const hardDrive = Device.fromPrimitives(
				buildBasePrimitives({
					categoryId: CategoryValues.HARDDRIVE,
					statusId: StatusOptions.INUSE,
					parentDeviceId: parentId
				})
			)

			expect(() =>
				validator.validate({
					device: hardDrive,
					typeOfSite: TypeOfSiteList.AGENCIA,
					generic: true,
					parentDevice: {
						id: parentId,
						categoryId: CategoryValues.COMPUTADORAS,
						statusId: StatusOptions.INUSE,
						employeeId: null,
						locationId: hardDrive.locationValue
					}
				})
			).toThrow('La categoría del dispositivo no está permitida como periférico.')
		})

		it('should reject a peripheral in blocked child statuses (INALMACEN, PORDESINCORPORAR, DESINCORPORADO)', () => {
			const parentId = randomUUID()
			for (const statusId of [
				StatusOptions.INALMACEN,
				StatusOptions.PORDESINCORPORAR,
				StatusOptions.DESINCORPORADO
			]) {
				const peripheral = Device.fromPrimitives(
					buildBasePrimitives({
						statusId,
						locationId: statusId === StatusOptions.DESINCORPORADO ? null : randomUUID(),
						parentDeviceId: parentId
					})
				)

				expect(() =>
					validator.validate({
						device: peripheral,
						typeOfSite: statusId === StatusOptions.INALMACEN ? TypeOfSiteList.ALMACEN : null,
						generic: true,
						parentDevice: {
							id: parentId,
							categoryId: CategoryValues.COMPUTADORAS,
							statusId: StatusOptions.INUSE
						}
					})
				).toThrow(
					'Un dispositivo en almacén, por desincorporar o desincorporado no puede estar asignado a una computadora.'
				)
			}
		})

		it('should reject if parentDevice metadata is missing or is not a computer category', () => {
			const parentId = randomUUID()
			const peripheral = Device.fromPrimitives(
				buildBasePrimitives({ statusId: StatusOptions.INUSE, parentDeviceId: parentId })
			)

			expect(() =>
				validator.validate({
					device: peripheral,
					typeOfSite: TypeOfSiteList.AGENCIA,
					generic: true,
					parentDevice: null
				})
			).toThrow(`No se encontraron datos del dispositivo padre <${parentId}> para validar.`)

			expect(() =>
				validator.validate({
					device: peripheral,
					typeOfSite: TypeOfSiteList.AGENCIA,
					generic: true,
					parentDevice: {
						id: parentId,
						categoryId: CategoryValues.MONITORES,
						statusId: StatusOptions.INUSE
					}
				})
			).toThrow('El dispositivo padre debe ser una computadora, laptop, servidor o all-in-one.')
		})

		it('should reject assigning a peripheral to an inactive parent (INALMACEN, PORDESINCORPORAR, DESINCORPORADO)', () => {
			const parentId = randomUUID()
			const peripheral = Device.fromPrimitives(
				buildBasePrimitives({ statusId: StatusOptions.INUSE, parentDeviceId: parentId })
			)

			for (const parentStatus of [
				StatusOptions.INALMACEN,
				StatusOptions.PORDESINCORPORAR,
				StatusOptions.DESINCORPORADO
			]) {
				expect(() =>
					validator.validate({
						device: peripheral,
						typeOfSite: TypeOfSiteList.AGENCIA,
						generic: true,
						parentDevice: {
							id: parentId,
							categoryId: CategoryValues.COMPUTADORAS,
							statusId: parentStatus
						}
					})
				).toThrow(
					'No se pueden asignar periféricos a un equipo en almacén, por desincorporar o desincorporado.'
				)
			}
		})

		it('should reject mismatched employeeId or locationId between peripheral and parent computer', () => {
			const parentId = randomUUID()
			const loc1 = randomUUID()
			const loc2 = randomUUID()
			const emp1 = randomUUID()
			const emp2 = randomUUID()

			const wrongEmployee = Device.fromPrimitives(
				buildBasePrimitives({
					statusId: StatusOptions.INUSE,
					employeeId: emp1,
					locationId: loc1,
					parentDeviceId: parentId
				})
			)

			expect(() =>
				validator.validate({
					device: wrongEmployee,
					typeOfSite: TypeOfSiteList.AGENCIA,
					generic: true,
					parentDevice: {
						id: parentId,
						categoryId: CategoryValues.LAPTOPS,
						statusId: StatusOptions.INUSE,
						employeeId: emp2,
						locationId: loc1
					}
				})
			).toThrow('El empleado asignado al periférico debe coincidir con el del equipo padre.')

			const wrongLocation = Device.fromPrimitives(
				buildBasePrimitives({
					statusId: StatusOptions.INUSE,
					employeeId: emp1,
					locationId: loc2,
					parentDeviceId: parentId
				})
			)

			expect(() =>
				validator.validate({
					device: wrongLocation,
					typeOfSite: TypeOfSiteList.AGENCIA,
					generic: true,
					parentDevice: {
						id: parentId,
						categoryId: CategoryValues.LAPTOPS,
						statusId: StatusOptions.INUSE,
						employeeId: emp1,
						locationId: loc1
					}
				})
			).toThrow('La ubicación del periférico debe coincidir con la del equipo padre.')
		})

		it.each([
			CategoryValues.FINANCIERASPRINTER,
			CategoryValues.LASERPRINTER,
			CategoryValues.INKPRINTER,
			CategoryValues.MFP
		])('should allow printer category %s to link as a peripheral of a parent computer', categoryId => {
			const validator = new DeviceConsistencyValidator()
			const empId = randomUUID()
			const locId = randomUUID()
			const parentId = randomUUID()

			const printerPeripheral = Device.fromPrimitives(
				buildBasePrimitives({
					categoryId,
					statusId: StatusOptions.INUSE,
					employeeId: empId,
					locationId: locId,
					parentDeviceId: parentId
				})
			)

			expect(() =>
				validator.validate({
					device: printerPeripheral,
					typeOfSite: TypeOfSiteList.AGENCIA,
					generic: false,
					parentDevice: {
						id: parentId,
						categoryId: CategoryValues.COMPUTADORAS,
						statusId: StatusOptions.INUSE,
						employeeId: empId,
						locationId: locId
					}
				})
			).not.toThrow()
		})

		it('should allow TELEVISORES to link as a peripheral of a parent computer', () => {
			const validator = new DeviceConsistencyValidator()
			const empId = randomUUID()
			const locId = randomUUID()
			const parentId = randomUUID()

			const tvPeripheral = Device.fromPrimitives(
				buildBasePrimitives({
					categoryId: CategoryValues.TELEVISORES,
					statusId: StatusOptions.INUSE,
					employeeId: empId,
					locationId: locId,
					parentDeviceId: parentId
				})
			)

			expect(() =>
				validator.validate({
					device: tvPeripheral,
					typeOfSite: TypeOfSiteList.AGENCIA,
					generic: false,
					parentDevice: {
						id: parentId,
						categoryId: CategoryValues.COMPUTADORAS,
						statusId: StatusOptions.INUSE,
						employeeId: empId,
						locationId: locId
					}
				})
			).not.toThrow()
		})

		it('should reject UPS as a peripheral of a parent computer', () => {
			const validator = new DeviceConsistencyValidator()
			const empId = randomUUID()
			const locId = randomUUID()
			const parentId = randomUUID()

			const upsDevice = Device.fromPrimitives(
				buildBasePrimitives({
					categoryId: CategoryValues.UPS,
					statusId: StatusOptions.INUSE,
					employeeId: empId,
					locationId: locId,
					parentDeviceId: parentId
				})
			)

			expect(() =>
				validator.validate({
					device: upsDevice,
					typeOfSite: TypeOfSiteList.AGENCIA,
					generic: false,
					parentDevice: {
						id: parentId,
						categoryId: CategoryValues.COMPUTADORAS,
						statusId: StatusOptions.INUSE,
						employeeId: empId,
						locationId: locId
					}
				})
			).toThrow('La categoría del dispositivo no está permitida como periférico.')
		})

		it.each([
			CategoryValues.SWITCHES,
			CategoryValues.ROUTERS,
			CategoryValues.ACCESSPOINTS,
			CategoryValues.TELEFONOSVOIP
		])('should reject network category %s as a peripheral of a parent computer', categoryId => {
			const validator = new DeviceConsistencyValidator()
			const empId = randomUUID()
			const locId = randomUUID()
			const parentId = randomUUID()

			const networkDevice = Device.fromPrimitives(
				buildBasePrimitives({
					categoryId,
					statusId: StatusOptions.INUSE,
					employeeId: empId,
					locationId: locId,
					parentDeviceId: parentId
				})
			)

			expect(() =>
				validator.validate({
					device: networkDevice,
					typeOfSite: TypeOfSiteList.AGENCIA,
					generic: false,
					parentDevice: {
						id: parentId,
						categoryId: CategoryValues.COMPUTADORAS,
						statusId: StatusOptions.INUSE,
						employeeId: empId,
						locationId: locId
					}
				})
			).toThrow('La categoría del dispositivo no está permitida como periférico.')
		})
	})
})

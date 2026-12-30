import { DeviceAgentSync } from '../../../../../src/Contexts/Device/Device/application/DeviceAgentSync'
import { type DeviceRepository } from '../../../../../src/Contexts/Device/Device/domain/repository/DeviceRepository'
import { type EmployeeRepository } from '../../../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'

describe('DeviceAgentSync', () => {
	it('should return unregistered when device is not found by serial or computerName', async () => {
		const deviceRepository = {
			searchBySerial: jest.fn().mockResolvedValue(null),
			searchByComputerName: jest.fn().mockResolvedValue(null)
		} as unknown as DeviceRepository
		const employeeRepository = { findByUserName: jest.fn() } as unknown as EmployeeRepository

		const useCase = new DeviceAgentSync({ deviceRepository, employeeRepository })
		const result = await useCase.run({ serial: 'SN-UNKNOWN', computerName: 'PC-NEW' })

		expect(result).toEqual({
			matched: false,
			action: 'unregistered',
			updatedFields: [],
			message: 'Equipo no registrado en inventario; requiere alta inicial.'
		})
	})

	it('should return unchanged without DB writes when telemetry matches existing device', async () => {
		const deviceRepository = {
			searchBySerial: jest.fn().mockResolvedValue({
				id: 'dev-1',
				employeeId: 'emp-1',
				computer: {
					computerName: 'PC-01',
					ipAddress: '10.235.1.50',
					macAddress: 'AA:BB:CC:DD:EE:FF',
					memoryRamCapacity: 16
				}
			}),
			searchByComputerName: jest.fn()
		} as unknown as DeviceRepository

		const employeeRepository = {
			findByUserName: jest.fn().mockResolvedValue({ id: 'emp-1', isStillWorking: true })
		} as unknown as EmployeeRepository

		const useCase = new DeviceAgentSync({ deviceRepository, employeeRepository })
		const result = await useCase.run({
			serial: 'SN-001',
			computerName: 'PC-01',
			ipAddress: '10.235.1.50',
			macAddress: 'aa:bb:cc:dd:ee:ff',
			ramGb: 16,
			loggedUser: 'amaneiro'
		})

		expect(result).toEqual({
			matched: true,
			action: 'unchanged',
			deviceId: 'dev-1',
			updatedFields: []
		})
	})
})

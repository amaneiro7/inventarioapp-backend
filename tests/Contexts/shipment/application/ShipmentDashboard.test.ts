import { ShipmentDashboard } from '../../../../src/Contexts/Shipment/Shipment/application/ShipmentDashboard'
import { type ShipmentDashboardDto } from '../../../../src/Contexts/Shipment/Shipment/domain/entity/ShipmentDashboard.dto'
import { type ShipmentDashboardRepository } from '../../../../src/Contexts/Shipment/Shipment/domain/repository/ShipmentDashboardRepository'

describe('ShipmentDashboard', () => {
	it('should return aggregated shipment dashboard metrics', async () => {
		const mockDashboard: ShipmentDashboardDto = {
			totals: {
				totalShipments: 25,
				pendingShipments: 3,
				inTransitShipments: 4,
				deliveredShipments: 17,
				cancelledShipments: 1,
				totalDevicesShipped: 62
			},
			shipmentsByStatus: [
				{ key: 'entregado', count: 17 },
				{ key: 'en_transito', count: 4 },
				{ key: 'pendiente', count: 3 },
				{ key: 'cancelado', count: 1 }
			],
			shipmentsByReason: [
				{ key: 'new_assignment', count: 20 },
				{ key: 'repair', count: 5 }
			],
			topDestinations: [{ siteId: 'site-1', siteName: 'Sede Principal', count: 12 }],
			monthlyShipments: [
				{ month: '2026-11', count: 8 },
				{ month: '2026-12', count: 10 }
			],
			inTransitList: [
				{
					id: 'ship-1',
					shipmentCode: 'ENV-2026-001',
					status: 'en_transito',
					reason: 'new_assignment',
					shipmentDate: new Date('2026-12-20T09:00:00.000Z'),
					destinationSiteName: 'Agencia Chacao',
					trackingNumber: 'TRK-991'
				}
			]
		}

		const shipmentDashboardRepository: jest.Mocked<ShipmentDashboardRepository> = {
			getDashboard: jest.fn().mockResolvedValue(mockDashboard)
		}

		const useCase = new ShipmentDashboard({ shipmentDashboardRepository })
		const result = await useCase.run()

		expect(shipmentDashboardRepository.getDashboard).toHaveBeenCalledTimes(1)
		expect(result).toEqual(mockDashboard)
	})
})

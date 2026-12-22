export interface ShipmentDashboardTotals {
	totalShipments: number
	pendingShipments: number
	inTransitShipments: number
	deliveredShipments: number
	cancelledShipments: number
	totalDevicesShipped: number
}

export interface ShipmentCountItem {
	key: string
	count: number
}

export interface ShipmentTopDestinationDto {
	siteId: string
	siteName: string
	count: number
}

export interface ShipmentMonthlyCountDto {
	month: string
	count: number
}

export interface PendingShipmentItemDto {
	id: string
	shipmentCode: string
	status: string
	reason: string
	shipmentDate: Date
	destinationSiteName: string
	trackingNumber: string | null
}

export interface ShipmentDashboardDto {
	totals: ShipmentDashboardTotals
	shipmentsByStatus: ShipmentCountItem[]
	shipmentsByReason: ShipmentCountItem[]
	topDestinations: ShipmentTopDestinationDto[]
	monthlyShipments: ShipmentMonthlyCountDto[]
	inTransitList: PendingShipmentItemDto[]
}

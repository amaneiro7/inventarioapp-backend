export interface SoftwareDashboardTotals {
	totalSoftware: number
	activeSoftware: number
	totalLicenses: number
	activeLicenses: number
	expiredLicenses: number
	expiringSoon30Days: number
	activeAssignments: number
	totalSeats: number
	usedSeats: number
	availableSeats: number
}

export interface SoftwareLicenseStatusCount {
	status: string
	count: number
}

export interface ExpiringSoftwareLicenseDto {
	id: string
	softwareId: string
	softwareName: string
	contractCode: string | null
	expirationDate: string
	totalSeats: number | null
	usedSeats: number
}

export interface TopAssignedSoftwareDto {
	softwareId: string
	softwareName: string
	publisher: string
	activeAssignments: number
}

export interface SoftwareDashboardDto {
	totals: SoftwareDashboardTotals
	licensesByStatus: SoftwareLicenseStatusCount[]
	expiringLicenses: ExpiringSoftwareLicenseDto[]
	topAssignedSoftware: TopAssignedSoftwareDto[]
}

import type { DeviceComputerParams } from '../../Device/Device/domain/dto/Computer.dto'
import type { ImportAliasEntityType } from './ImportAliasEntityType'

export interface RawExcelDeviceRow {
	rowNumber: number
	usuario: string | null
	ubicacion: string | null
	nombreEquipo: string | null
	sistemaOperativo: string | null
	versionSo: string | null
	arquitectura: string | null
	ipAddress: string | null
	fabricante: string | null
	tipo: string | null
	ram: number | null
	ramModulos: string | null
	ramTipo: string | null
	hddPrincipal: number | null
	hddRestante: number | null
	serial: string | null
	modelo: string | null
	procesador: string | null
}

export interface ErrorsSheetSampleRow {
	ip: string | null
	nombre: string | null
	error: string | null
}

export interface ErrorsSheetSummary {
	totalRows: number
	byErrorType: Record<string, number>
	sample: ErrorsSheetSampleRow[]
}

export interface ParsedImportWorkbook {
	sheetName: string
	rows: RawExcelDeviceRow[]
	errorsSheet: ErrorsSheetSummary | null
}

export interface CatalogSuggestion {
	id: string
	label: string
	confidence: number
}

export interface UnresolvedDependency {
	entityType: ImportAliasEntityType
	sourceValue: string
	normalizedSource: string
	affectedRowsCount: number
	sampleRowNumbers: number[]
	reason: string
	suggestions: CatalogSuggestion[]
}

export interface FieldDiff {
	field: string
	oldValue: unknown
	newValue: unknown
	oldLabel?: string | null
	newLabel?: string | null
}

export type DeviceImportAction = 'CREATE' | 'UPDATE' | 'UNCHANGED' | 'NEEDS_REVIEW'

export interface DeviceImportPreviewItem {
	rowNumber: number
	action: DeviceImportAction
	matchedBy: 'serial' | 'computerName' | null
	existingDeviceId: string | null
	existingVersion: number | null
	serial: string | null
	computerName: string | null
	ipAddress: string | null
	ubicacion: string | null
	usuario: string | null
	diffs: FieldDiff[]
	reasons: string[]
	warnings: string[]
	createPayload: DeviceComputerParams | null
	updatePayload: (Partial<DeviceComputerParams> & { version?: number }) | null
}

export interface DeviceImportPreviewSummary {
	totalRows: number
	toCreate: number
	toUpdate: number
	unchanged: number
	needsReview: number
	unresolvedDependenciesCount: number
	errorsSheetRows: number
}

export interface DeviceImportPreviewResult {
	sheetName: string
	summary: DeviceImportPreviewSummary
	errorsSheet: ErrorsSheetSummary | null
	unresolvedDependencies: UnresolvedDependency[]
	items: DeviceImportPreviewItem[]
}

export interface DeviceImportAppliedItem {
	rowNumber: number
	action: 'CREATE' | 'UPDATE'
	serial: string | null
	computerName: string | null
	ipAddress: string | null
	ubicacion: string | null
	diffs: FieldDiff[]
	warnings: string[]
}

export interface DeviceImportPendingReviewItem {
	rowNumber: number
	serial: string | null
	computerName: string | null
	ipAddress: string | null
	ubicacion: string | null
	reasons: string[]
	warnings: string[]
}

export interface DeviceImportApplyFailure {
	rowNumber: number
	action: 'CREATE' | 'UPDATE'
	serial: string | null
	computerName: string | null
	error: string
}

export interface DeviceImportApplyResult {
	sheetName: string
	persistedAliasesCount: number
	summary: {
		totalEvaluated: number
		created: number
		updated: number
		skippedUnchanged: number
		skippedNeedsReview: number
		failed: number
	}
	applied: DeviceImportAppliedItem[]
	pendingReview: DeviceImportPendingReviewItem[]
	unresolvedDependencies: UnresolvedDependency[]
	failed: DeviceImportApplyFailure[]
	errorsSheet: ErrorsSheetSummary | null
}

export interface LocationCatalogItem {
	id: string
	name: string
	typeOfSiteId: string | null
	subnet?: string | null
}

export interface BrandCatalogItem {
	id: string
	name: string
}

export interface ModelCatalogItem {
	id: string
	name: string
	brandId: string
	categoryId: string
	generic: boolean
	memoryRamSlotQuantity?: number | null
}

export interface ProcessorCatalogItem {
	id: string
	name: string
	productCollection: string
	numberModel: string
	frequency: string
}

export interface OperatingSystemCatalogItem {
	id: string
	name: string
	version: string
	buildNumber: string
	operatingSystemFamilyId: string
}

export interface OperatingSystemArqCatalogItem {
	id: string
	name: string
}

export interface HardDriveCapacityCatalogItem {
	id: string
	name: string
}

export interface HardDriveTypeCatalogItem {
	id: string
	name: string
}

export interface EmployeeCatalogItem {
	id: string
	userName: string
	name: string
	lastName: string
	isStillWorking: boolean
}

export interface ExistingDeviceCatalogItem {
	id: string
	serial: string | null
	activo: string | null
	statusId: string
	categoryId: string
	brandId: string
	modelId: string
	employeeId: string | null
	locationId: string | null
	observation: string | null
	stockNumber: string | null
	parentDeviceId: string | null
	version: number
	computer: {
		computerName: string | null
		processorId: string | null
		memoryRam: number[]
		memoryRamCapacity: number
		hardDriveCapacityId: string | null
		hardDriveTypeId: string | null
		operatingSystemId: string | null
		operatingSystemArqId: string | null
		macAddress: string | null
		ipAddress: string | null
	} | null
}

export interface ImportCatalogSnapshot {
	locations: LocationCatalogItem[]
	brands: BrandCatalogItem[]
	models: ModelCatalogItem[]
	processors: ProcessorCatalogItem[]
	operatingSystems: OperatingSystemCatalogItem[]
	operatingSystemArqs: OperatingSystemArqCatalogItem[]
	hardDriveCapacities: HardDriveCapacityCatalogItem[]
	hardDriveTypes: HardDriveTypeCatalogItem[]
	employees: EmployeeCatalogItem[]
	devicesBySerial: Map<string, ExistingDeviceCatalogItem>
	devicesByComputerName: Map<string, ExistingDeviceCatalogItem>
}

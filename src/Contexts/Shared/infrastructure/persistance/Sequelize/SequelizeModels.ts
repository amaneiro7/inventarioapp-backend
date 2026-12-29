import type { Model, ModelStatic, Sequelize } from 'sequelize'
import type { CategoryDto } from '../../../../Category/Category/domain/entity/Category.dto'
import type { MainCategoryDto } from '../../../../Category/MainCategory/domain/entity/MainCategory.dto'
import type { BrandDto } from '../../../../Brand/domain/entity/Brand.dto'
import type { ModelSeriesDto } from '../../../../ModelSeries/ModelSeries/domain/dto/ModelSeries.dto'
import type { StatusDto } from '../../../../Device/Status/domain/entity/Status.dto'
import type { DeviceDto } from '../../../../Device/Device/domain/dto/Device.dto'
import type { ProcessorDto } from '../../../../Features/Processor/domain/entity/Processor.dto'
import type { HardDriveCapacityDto } from '../../../../Features/HardDrive/HardDriveCapacity/domain/entity/HardDriveCapacity.dto'
import type { HardDriveTypeDto } from '../../../../Features/HardDrive/HardDriveType/domain/entity/HardDriveType.dto'
import type { OperatingSystemDto } from '../../../../Features/OperatingSystem/OperatingSystem/domain/entity/OperatingSystem.dto'
import type { OperatingSystemArqDto } from '../../../../Features/OperatingSystem/OperatingSystemArq/domain/entity/OperatingSystemArq.dto'
import type { UserDto } from '../../../../User/user/domain/entity/User.dto'
import type { RoleDto } from '../../../../User/Role/domain/entity/Role.dto'
import type { StateDto } from '../../../../Location/State/domain/entity/State.dto'
import type { CityDto } from '../../../../Location/City/domain/entity/City.dto'
import type { TypeOfSiteDto } from '../../../../Location/TypeOfSite/domain/entity/TypeOfSite.dto'
import type { RegionDto } from '../../../../Location/Region/domain/entity/Region.dto'
import type { SiteDto } from '../../../../Location/Site/domain/entity/Site.dto'
import type { LocationDto } from '../../../../Location/Location/domain/entity/Location.dto'
import type { CargoDto } from '../../../../employee/Cargo/domain/entity/Cargo.dto'
import type { EmployeeDto } from '../../../../employee/Employee/domain/entity/Employee.dto'
import type { InputTypeDto } from '../../../../ModelSeries/InputType/domain/entity/InputType.dto'
import type { MemoryRamTypeDto } from '../../../../Features/MemoryRam/MemoryRamType/domain/entity/MemoryRam.dto'
import type { ShipmentDto } from '../../../../Shipment/Shipment/domain/entity/Shipment.dto'
import type { ShipmentDeviceDto } from '../../../../Shipment/ShipmentDevice/domain/entity/ShipmentDevice.dto'
import type { PermissionDto } from '../../../../AccessControl/Permission/domain/entity/Permission.dto'
import type { PermissionGroupDto } from '../../../../AccessControl/PermissionGroup/domain/entity/PermissionGroup.dto'
import type { AccessPolicyDto } from '../../../../AccessControl/AccessPolicy/domain/entity/AccessPolicy.dto'
import type { ComputerModelsDto } from '../../../../ModelSeries/ModelSeries/domain/dto/ComputerModels.dto'
import type { LaptopModelsDto } from '../../../../ModelSeries/ModelSeries/domain/dto/LaptopsModels.dto'
import type { MonitorModelsDto } from '../../../../ModelSeries/ModelSeries/domain/dto/MonitoModels.dto'
import type { PrinteModelsDto } from '../../../../ModelSeries/ModelSeries/domain/dto/ModelPrinters.dto'
import type { KeyboardModelsDto } from '../../../../ModelSeries/ModelSeries/domain/dto/KeyboardModels.dto'
import type { MouseModelsDto } from '../../../../ModelSeries/ModelSeries/domain/dto/MouseModels.dto'
import type { DeviceComputerDto } from '../../../../Device/Device/domain/dto/Computer.dto'
import type { DeviceHardDriveDto } from '../../../../Device/Device/domain/dto/HardDrive.dto'
import type { DevicePrinterDto } from '../../../../Device/Device/domain/dto/Printer.dto'
import type { HistoryDto } from '../../../../History/domain/entity/History.dto'
import type { ISPLinkDto } from '../../../../Location/ISPLinks/domain/entity/ISPLink.dto'
import type { UnidadDto } from '../../../../employee/Unidad/domain/entity/Unidad.dto'
import type { MigrationRuleDto } from '../../../../Device/features/deviceEvaluation/domain/entity/MigrationRule.dto'
import type { OperatingSystemFamilyDto } from '../../../../Features/OperatingSystem/OperatingSystemFamily/domain/entity/OperatingSystemFamily.dto'
import type { DeviceMonitoringDto } from '../../../../Device/DeviceMonitoring/domain/entity/DeviceMonitoring.dto'
import type { LocationMonitoringDto } from '../../../../Location/LocationMonitoring/domain/entity/LocationMonitoring.dto'
import type { SoftwareDto } from '../../../../Software/Software/domain/entity/Software.dto'
import type { SoftwareLicenseDto } from '../../../../Software/SoftwareLicense/domain/entity/SoftwareLicense.dto'
import type { SoftwareAssignmentDto } from '../../../../Software/SoftwareAssignment/domain/entity/SoftwareAssignment.dto'
import type { ManualDto } from '../../../../KnowledgeBase/Manual/domain/entity/Manual.dto'
import type { KnownErrorDto } from '../../../../KnowledgeBase/KnownError/domain/entity/KnownError.dto'
import type { ImportAliasDto } from '../../../../Import/domain/ImportAlias.dto'
import type {
	TicketAreaDto,
	TicketCategoryDto,
	TicketRoutingRuleDto,
	TicketTemplateDto
} from '../../../../Ticket/Catalog/domain/entity/TicketCatalog.dto'
import type {
	TicketActivityDto,
	TicketApprovalDto,
	TicketAttachmentDto,
	TicketChecklistItemDto,
	TicketCommentDto,
	TicketDto
} from '../../../../Ticket/Ticket/domain/entity/Ticket.dto'

export type SequelizeModels = Sequelize['models'] & {
	Category: ModelStatic<Model<CategoryDto>>
	MainCategory: ModelStatic<Model<MainCategoryDto>>
	Brand: ModelStatic<Model<BrandDto>>
	Model: ModelStatic<Model<ModelSeriesDto>>
	ModelComputer: ModelStatic<Model<ComputerModelsDto>>
	ModelLaptop: ModelStatic<Model<LaptopModelsDto>>
	ModelMonitor: ModelStatic<Model<MonitorModelsDto>>
	ModelPrinter: ModelStatic<Model<PrinteModelsDto>>
	ModelKeyboard: ModelStatic<Model<KeyboardModelsDto>>
	ModelMouse: ModelStatic<Model<MouseModelsDto>>
	Status: ModelStatic<Model<StatusDto>>
	Device: ModelStatic<Model<DeviceDto>>
	DeviceComputer: ModelStatic<Model<DeviceComputerDto>>
	DeviceMonitoring: ModelStatic<Model<DeviceMonitoringDto>>
	DeviceHardDrive: ModelStatic<Model<DeviceHardDriveDto>>
	DevicePrinter: ModelStatic<Model<DevicePrinterDto>>
	Processor: ModelStatic<Model<ProcessorDto>>
	MigrationRule: ModelStatic<Model<MigrationRuleDto>>
	MemoryRamType: ModelStatic<Model<MemoryRamTypeDto>>
	HardDriveCapacity: ModelStatic<Model<HardDriveCapacityDto>>
	HardDriveType: ModelStatic<Model<HardDriveTypeDto>>
	OperatingSystemFamily: ModelStatic<Model<OperatingSystemFamilyDto>>
	OperatingSystemVersion: ModelStatic<Model<OperatingSystemDto>>
	OperatingSystemArq: ModelStatic<Model<OperatingSystemArqDto>>
	User: ModelStatic<Model<UserDto>>
	Role: ModelStatic<Model<RoleDto>>
	History: ModelStatic<Model<HistoryDto>>
	State: ModelStatic<Model<StateDto>>
	City: ModelStatic<Model<CityDto>>
	TypeOfSite: ModelStatic<Model<TypeOfSiteDto>>
	Region: ModelStatic<Model<RegionDto>>
	Site: ModelStatic<Model<SiteDto>>
	Location: ModelStatic<Model<LocationDto>>
	LocationMonitoring: ModelStatic<Model<LocationMonitoringDto>>
	ISPLink: ModelStatic<Model<ISPLinkDto>>
	Unidad: ModelStatic<Model<UnidadDto>>
	Cargo: ModelStatic<Model<CargoDto>>
	Employee: ModelStatic<Model<EmployeeDto>>
	InputType: ModelStatic<Model<InputTypeDto>>
	Shipment: ModelStatic<Model<ShipmentDto>>
	ShipmentDevice: ModelStatic<Model<ShipmentDeviceDto>>
	Permission: ModelStatic<Model<PermissionDto>>
	PermissionGroup: ModelStatic<Model<PermissionGroupDto>>
	AccessPolicy: ModelStatic<Model<AccessPolicyDto>>
	Software: ModelStatic<Model<SoftwareDto>>
	SoftwareLicense: ModelStatic<Model<SoftwareLicenseDto>>
	SoftwareAssignment: ModelStatic<Model<SoftwareAssignmentDto>>
	Manual: ModelStatic<Model<ManualDto>>
	KnownError: ModelStatic<Model<KnownErrorDto>>
	ImportAlias: ModelStatic<Model<ImportAliasDto>>
	TicketArea: ModelStatic<Model<TicketAreaDto>>
	TicketCategory: ModelStatic<Model<TicketCategoryDto>>
	TicketTemplate: ModelStatic<Model<TicketTemplateDto>>
	TicketRoutingRule: ModelStatic<Model<TicketRoutingRuleDto>>
	Ticket: ModelStatic<Model<TicketDto>>
	TicketApproval: ModelStatic<Model<TicketApprovalDto>>
	TicketComment: ModelStatic<Model<TicketCommentDto>>
	TicketAttachment: ModelStatic<Model<TicketAttachmentDto>>
	TicketChecklistItem: ModelStatic<Model<TicketChecklistItemDto>>
	TicketActivity: ModelStatic<Model<TicketActivityDto>>
}

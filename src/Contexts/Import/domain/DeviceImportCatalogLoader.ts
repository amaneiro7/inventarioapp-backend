import type { ImportCatalogSnapshot } from './DeviceImportTypes'

export abstract class DeviceImportCatalogLoader {
	abstract loadSnapshot(): Promise<ImportCatalogSnapshot>
}

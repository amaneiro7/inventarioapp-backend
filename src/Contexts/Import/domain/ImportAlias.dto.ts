import type { ImportAliasEntityType } from './ImportAliasEntityType'

export interface ImportAliasPrimitives {
	id: string
	entityType: ImportAliasEntityType
	sourceValue: string
	normalizedSource: string
	targetId: string
	createdBy: string | null
	createdAt?: Date
	updatedAt?: Date
}

export type ImportAliasDto = ImportAliasPrimitives

export interface UpsertImportAliasInput {
	entityType: ImportAliasEntityType | string
	sourceValue: string
	targetId: string
}

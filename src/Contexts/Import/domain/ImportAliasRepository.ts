import type { ImportAliasDto, ImportAliasPrimitives } from './ImportAlias.dto'
import type { ImportAliasEntityType } from './ImportAliasEntityType'

export abstract class ImportAliasRepository {
	abstract findAll(entityType?: ImportAliasEntityType): Promise<ImportAliasDto[]>
	abstract upsertMany(aliases: ImportAliasPrimitives[]): Promise<ImportAliasDto[]>
	abstract delete(id: string): Promise<boolean>
}

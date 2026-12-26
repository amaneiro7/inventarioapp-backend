import { InvalidArgumentError } from '../../Shared/domain/errors/ApiError'
import { ImportAlias } from '../domain/ImportAlias'
import { ImportAliasEntityType, VALID_IMPORT_ALIAS_ENTITY_TYPES } from '../domain/ImportAliasEntityType'
import type { ImportAliasDto, UpsertImportAliasInput } from '../domain/ImportAlias.dto'
import type { ImportAliasRepository } from '../domain/ImportAliasRepository'

export class ImportAliasManager {
	private readonly importAliasRepository: ImportAliasRepository

	constructor({ importAliasRepository }: { importAliasRepository: ImportAliasRepository }) {
		this.importAliasRepository = importAliasRepository
	}

	async list(entityType?: string): Promise<ImportAliasDto[]> {
		if (!entityType) {
			return this.importAliasRepository.findAll()
		}
		const normalized = entityType.trim().toUpperCase()
		if (!VALID_IMPORT_ALIAS_ENTITY_TYPES.has(normalized)) {
			throw new InvalidArgumentError(
				`Tipo de alias inválido: <${entityType}>. Valores permitidos: ${Array.from(VALID_IMPORT_ALIAS_ENTITY_TYPES).join(', ')}.`
			)
		}
		return this.importAliasRepository.findAll(normalized as ImportAliasEntityType)
	}

	async upsertMany(items: UpsertImportAliasInput[], userId?: string | null): Promise<ImportAliasDto[]> {
		if (!Array.isArray(items) || items.length === 0) {
			throw new InvalidArgumentError('Debe enviar al menos un alias para guardar.')
		}
		const entities = items.map(item =>
			ImportAlias.create({
				entityType: item.entityType,
				sourceValue: item.sourceValue,
				targetId: item.targetId,
				createdBy: userId ?? null
			}).toPrimitives()
		)
		return this.importAliasRepository.upsertMany(entities)
	}

	async remove(id: string): Promise<boolean> {
		const trimmed = String(id ?? '').trim()
		if (!trimmed) {
			throw new InvalidArgumentError('El id del alias es obligatorio.')
		}
		return this.importAliasRepository.delete(trimmed)
	}
}

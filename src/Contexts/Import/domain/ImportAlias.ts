import { randomUUID } from 'node:crypto'
import { InvalidArgumentError } from '../../Shared/domain/errors/ApiError'
import { ImportAliasEntityType, VALID_IMPORT_ALIAS_ENTITY_TYPES } from './ImportAliasEntityType'
import { normalizeAliasKey } from './ImportNormalizer'
import type { ImportAliasPrimitives } from './ImportAlias.dto'

export class ImportAlias {
	constructor(
		public readonly id: string,
		public readonly entityType: ImportAliasEntityType,
		public readonly sourceValue: string,
		public readonly normalizedSource: string,
		public readonly targetId: string,
		public readonly createdBy: string | null,
		public readonly createdAt?: Date,
		public readonly updatedAt?: Date
	) {}

	static create(params: {
		entityType: ImportAliasEntityType | string
		sourceValue: string
		targetId: string
		createdBy?: string | null
	}): ImportAlias {
		const rawEntityType = String(params.entityType ?? '')
			.trim()
			.toUpperCase()
		if (!VALID_IMPORT_ALIAS_ENTITY_TYPES.has(rawEntityType)) {
			throw new InvalidArgumentError(
				`Tipo de alias inválido: <${params.entityType}>. Valores permitidos: ${Array.from(VALID_IMPORT_ALIAS_ENTITY_TYPES).join(', ')}.`
			)
		}

		const sourceValue = String(params.sourceValue ?? '').trim()
		if (!sourceValue) {
			throw new InvalidArgumentError('El valor de origen (sourceValue) del alias es obligatorio.')
		}
		if (sourceValue.length > 255) {
			throw new InvalidArgumentError(
				'El valor de origen (sourceValue) del alias no puede exceder 255 caracteres.'
			)
		}

		const normalizedSource = normalizeAliasKey(sourceValue)
		if (!normalizedSource) {
			throw new InvalidArgumentError('El valor de origen (sourceValue) no produce una clave normalizada válida.')
		}

		const targetId = String(params.targetId ?? '').trim()
		if (!targetId) {
			throw new InvalidArgumentError('El identificador destino (targetId) del alias es obligatorio.')
		}
		if (targetId.length > 100) {
			throw new InvalidArgumentError(
				'El identificador destino (targetId) del alias no puede exceder 100 caracteres.'
			)
		}

		const now = new Date()
		return new ImportAlias(
			randomUUID(),
			rawEntityType as ImportAliasEntityType,
			sourceValue,
			normalizedSource,
			targetId,
			params.createdBy ?? null,
			now,
			now
		)
	}

	static fromPrimitives(primitives: ImportAliasPrimitives): ImportAlias {
		return new ImportAlias(
			primitives.id,
			primitives.entityType,
			primitives.sourceValue,
			primitives.normalizedSource,
			primitives.targetId,
			primitives.createdBy,
			primitives.createdAt,
			primitives.updatedAt
		)
	}

	toPrimitives(): ImportAliasPrimitives {
		return {
			id: this.id,
			entityType: this.entityType,
			sourceValue: this.sourceValue,
			normalizedSource: this.normalizedSource,
			targetId: this.targetId,
			createdBy: this.createdBy,
			...(this.createdAt ? { createdAt: this.createdAt } : {}),
			...(this.updatedAt ? { updatedAt: this.updatedAt } : {})
		}
	}
}

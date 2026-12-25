import { UnidadDoesNotExistError } from '../errors/UnidadDoesNotExistError'
import { UnidadHierarchyViolationError } from '../errors/UnidadHierarchyViolationError'
import { type UnidadRepository } from '../repository/UnidadRepository'
import { type Primitives } from '../../../../Shared/domain/value-object/Primitives'
import { type UnidadId } from '../valueObject/UnidadId'
import { type RangeLevel } from '../valueObject/RangeLevel'

/**
 * Domain service to validate hierarchical constraints for a Unidad.
 */
export class UnidadHierarchyValidator {
	constructor(private readonly repository: UnidadRepository) {}

	/**
	 * Validates that the parent exists and has a superior hierarchical level,
	 * prevents self-referencing, and ensures direct children remain valid when updating level.
	 *
	 * @param {Primitives<RangeLevel>} childLevel - The level of the unit being created/updated.
	 * @param {Primitives<UnidadId> | null} parentId - The ID of the parent unit.
	 * @param {Primitives<UnidadId>} [currentId] - The ID of the unit being updated, if applicable.
	 * @throws {UnidadDoesNotExistError} If the parent unit is not found.
	 * @throws {UnidadHierarchyViolationError} If hierarchy constraints are violated.
	 */
	async validate(
		childLevel: Primitives<RangeLevel>,
		parentId: Primitives<UnidadId> | null,
		currentId?: Primitives<UnidadId>
	): Promise<void> {
		if (currentId && parentId && parentId === currentId) {
			throw new UnidadHierarchyViolationError('Una unidad no puede ser su propia unidad padre.')
		}

		if (parentId) {
			const parent = await this.repository.findById(parentId)

			if (!parent) {
				throw new UnidadDoesNotExistError(parentId)
			}

			// Regla: El nivel del padre debe ser numéricamente menor que el del hijo para ser "superior".
			// Si el padre es Nivel 3 y el hijo es Nivel 3 -> Error.
			// Si el padre es Nivel 4 y el hijo es Nivel 3 -> Error.
			// Si el padre es Nivel 2 y el hijo es Nivel 3 -> OK.
			if (parent.level >= childLevel) {
				throw new UnidadHierarchyViolationError()
			}
		}

		if (currentId) {
			const children = await this.repository.findByParentId(currentId)
			const hasInvalidChild = children.some(child => child.level <= childLevel)
			if (hasInvalidChild) {
				throw new UnidadHierarchyViolationError(
					'No se puede asignar este nivel porque existen unidades dependientes con un nivel igual o superior.'
				)
			}
		}
	}
}

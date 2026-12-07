import { AggregateRoot } from '../../../../../Shared/domain/AggregateRoot'
import { OperatingSystemFamilyId } from '../valueObject/OperatingSystemFamilyId'
import { OperatingSystemFamilyName } from '../valueObject/OperatingSystemFamilyName'
import { OperatingSystemId } from '../../../OperatingSystem/domain/valueObject/OperatingSystemId'
import type { Primitives } from '../../../../../Shared/domain/value-object/Primitives'
import type { OperatingSystemFamilyDto, OperatingSystemFamilyPrimitives } from './OperatingSystemFamily.dto'

/**
 * @description Represents the OperatingSystem domain entity.
 */
export class OperatingSystemFamily extends AggregateRoot {
	constructor(
		private readonly id: OperatingSystemFamilyId,
		private readonly name: OperatingSystemFamilyName
	) {
		super()
	}

	static fromPrimitives(primitives: OperatingSystemFamilyDto): OperatingSystemFamily {
		return new OperatingSystemFamily(
			new OperatingSystemFamilyId(primitives.id),
			new OperatingSystemFamilyName(primitives.name)
		)
	}

	toPrimitives(): OperatingSystemFamilyPrimitives {
		return {
			id: this.idValue,
			name: this.nameValue
		}
	}

	get idValue(): Primitives<OperatingSystemId> {
		return this.id.value
	}

	get nameValue(): Primitives<OperatingSystemFamilyName> {
		return this.name.value
	}
}

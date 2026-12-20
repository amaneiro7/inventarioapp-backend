import { AggregateRoot } from '../../../../../Shared/domain/AggregateRoot'
import { OperatingSystemBuildNumber } from '../valueObject/OperatingSystemBuildNumber'
import { OperatingSystemId } from '../valueObject/OperatingSystemId'
import { OperatingSystemName } from '../valueObject/OperatingSystemName'
import { OperatingSystemVersion } from '../valueObject/OperatingSystemVersion'
import { OperatingSystemFamilyId } from '../../../OperatingSystemFamily/domain/valueObject/OperatingSystemFamilyId'
import type { Primitives } from '../../../../../Shared/domain/value-object/Primitives'
import type { OperatingSystemDto, OperatingSystemParams, OperatingSystemPrimitives } from './OperatingSystem.dto'

/**
 * @description Represents the OperatingSystem domain entity.
 */
export class OperatingSystem extends AggregateRoot {
	constructor(
		private readonly id: OperatingSystemId,
		private name: OperatingSystemName,
		private buildNumber: OperatingSystemBuildNumber,
		private version: OperatingSystemVersion,
		private operatingSystemFamilyId: OperatingSystemFamilyId
	) {
		super()
	}

	static create(params: OperatingSystemParams & { id: Primitives<OperatingSystemId> }): OperatingSystem {
		const id = new OperatingSystemId(params.id)
		const name = new OperatingSystemName(params.name)
		const buildNumber = new OperatingSystemBuildNumber(params.buildNumber ?? null)
		const version = new OperatingSystemVersion(params.version ?? null)
		const operatingSystemFamilyId = new OperatingSystemFamilyId(params.operatingSystemFamilyId)

		return new OperatingSystem(id, name, buildNumber, version, operatingSystemFamilyId)
	}

	static fromPrimitives(primitives: OperatingSystemDto): OperatingSystem {
		return new OperatingSystem(
			new OperatingSystemId(primitives.id),
			new OperatingSystemName(primitives.name),
			new OperatingSystemBuildNumber(primitives.buildNumber),
			new OperatingSystemVersion(primitives.version),
			new OperatingSystemFamilyId(primitives.operatingSystemFamilyId)
		)
	}

	toPrimitives(): OperatingSystemPrimitives {
		return {
			id: this.idValue,
			name: this.nameValue,
			buildNumber: this.buildNumberValue,
			version: this.versionValue,
			operatingSystemFamilyId: this.operatingSystemFamilyValue
		}
	}

	updateName(newName: Primitives<OperatingSystemName>): void {
		this.name = new OperatingSystemName(newName)
	}

	updateBuildNumber(newBuildNumber: Primitives<OperatingSystemBuildNumber>): void {
		this.buildNumber = new OperatingSystemBuildNumber(newBuildNumber)
	}

	updateVersion(newVersion: Primitives<OperatingSystemVersion>): void {
		this.version = new OperatingSystemVersion(newVersion)
	}

	updateOperatingSystemFamilyId(newFamilyId: Primitives<OperatingSystemFamilyId>): void {
		this.operatingSystemFamilyId = new OperatingSystemFamilyId(newFamilyId)
	}

	get idValue(): Primitives<OperatingSystemId> {
		return this.id.value
	}

	get nameValue(): Primitives<OperatingSystemName> {
		return this.name.value
	}
	get buildNumberValue(): Primitives<OperatingSystemBuildNumber> {
		return this.buildNumber.value
	}
	get versionValue(): Primitives<OperatingSystemVersion> {
		return this.version.value
	}
	get operatingSystemFamilyValue(): Primitives<OperatingSystemFamilyId> {
		return this.operatingSystemFamilyId.value
	}
}

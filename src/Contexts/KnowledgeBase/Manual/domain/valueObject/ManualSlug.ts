import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class ManualSlug extends StringValueObject {
	private readonly MIN_LENGTH = 3
	private readonly MAX_LENGTH = 220

	constructor(readonly value: string) {
		super(value)
		this.ensureLengthIsBiggerThan(this.MIN_LENGTH, this.value)
		this.ensureLengthIsSmallerThan(this.MAX_LENGTH, this.value)
		this.ensureMatchesPattern(
			/^[a-z0-9]+(?:-[a-z0-9]+)*$/,
			this.value,
			'El slug del manual solo puede contener minúsculas, números y guiones.'
		)
	}

	static fromTitle(title: string): ManualSlug {
		const slug = title
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.toLowerCase()
			.trim()
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')

		if (slug.length < 3) {
			throw new InvalidArgumentError(
				'No se pudo generar un slug válido de al menos 3 caracteres a partir del título.'
			)
		}

		return new ManualSlug(slug.slice(0, 220).replace(/-+$/g, ''))
	}
}

import { StringValueObject } from '../../../Shared/domain/value-object/StringValueObject'

const VALID_BOOLEAN_VALUES = new Set(['true', 'false', '1', '0', 't', 'f'])

export class SettingsValue extends StringValueObject {
	public asNumber(): number {
		const trimmed = this.value.trim()
		if (trimmed === '') {
			throw new Error(`El valor '${this.value}' no es un número válido.`)
		}
		const num = Number(trimmed)
		if (!Number.isFinite(num)) {
			throw new Error(`El valor '${this.value}' no es un número válido.`)
		}
		return num
	}

	public assertValidBoolean(): boolean {
		const normalizedValue = this.value.trim().toLowerCase()
		if (!VALID_BOOLEAN_VALUES.has(normalizedValue)) {
			throw new Error(`El valor '${this.value}' no es un booleano válido.`)
		}
		return normalizedValue === 'true' || normalizedValue === '1' || normalizedValue === 't'
	}

	public asBoolean(): boolean {
		const normalizedValue = this.value.trim().toLowerCase()
		return normalizedValue === 'true' || normalizedValue === '1' || normalizedValue === 't'
	}

	public asDayOfWeek(): number {
		const day = this.asNumber()
		if (!Number.isInteger(day) || day < 0 || day > 6) {
			throw new Error(`El valor '${this.value}' no es un día de semana válido (0-6).`)
		}
		return day
	}

	public asJson<T>(): T {
		return JSON.parse(this.value)
	}

	public assertValidArray(): string[] {
		return this.parseArrayStrict()
	}

	public toStringArray(): string[] {
		try {
			return this.parseArrayStrict()
		} catch {
			return []
		}
	}

	private parseArrayStrict(rawInput: string = this.value): string[] {
		const raw = rawInput.trim()

		try {
			const parsed: unknown = JSON.parse(raw)
			if (Array.isArray(parsed)) {
				return parsed.map(item => String(item).trim()).filter(Boolean)
			}
			if (typeof parsed === 'string') {
				const inner = parsed.trim()
				if (inner.startsWith('[') && inner.endsWith(']')) {
					return this.parseArrayStrict(inner)
				}
			}
		} catch {
			// Fallback to bracket-delimited array parsing below
		}

		if (raw.startsWith('[') && raw.endsWith(']')) {
			const content = raw.slice(1, -1).trim()
			if (content === '') {
				return []
			}
			return content
				.split(',')
				.map(item => item.trim())
				.map(item => item.replace(/^['"]|['"]$/g, '').trim())
				.filter(Boolean)
		}

		throw new Error(`El valor '${this.value}' no tiene un formato de array válido.`)
	}
}

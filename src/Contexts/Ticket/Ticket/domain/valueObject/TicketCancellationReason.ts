import { AcceptedNullStringValueObject } from '../../../../Shared/domain/value-object/AcceptedNullStringValueObject'

export class TicketCancellationReason extends AcceptedNullStringValueObject {
	constructor(value: string | null | undefined) {
		super(value && value.trim().length > 0 ? value : null)
	}
}

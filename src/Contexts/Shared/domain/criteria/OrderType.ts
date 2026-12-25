import { EnumValueObject } from '../value-object/EnumValueObject'
import { InvalidArgumentError } from '../errors/ApiError'

export enum OrderTypes {
	ASC = 'asc',
	DESC = 'desc',
	NONE = 'none'
}

export class OrderType extends EnumValueObject<OrderTypes> {
	constructor(value: OrderTypes) {
		super(value, Object.values(OrderTypes))
	}

	static fromValue(value: string): OrderType {
		const normalized = value.trim().toLowerCase()
		for (const orderTypeValue of Object.values(OrderTypes)) {
			if (normalized === orderTypeValue.toString()) {
				return new OrderType(orderTypeValue)
			}
		}

		throw new InvalidArgumentError(`The order type ${value} is invalid`)
	}

	public isNone(): boolean {
		return this.value === OrderTypes.NONE
	}

	public isAsc(): boolean {
		return this.value === OrderTypes.ASC
	}

	protected throwErrorForInvalidValue(value: OrderTypes): void {
		throw new InvalidArgumentError(`The order type ${value} is invalid`)
	}
}

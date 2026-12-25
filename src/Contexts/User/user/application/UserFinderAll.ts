import { type Criteria } from '../../../Shared/domain/criteria/Criteria'
import { Filter } from '../../../Shared/domain/criteria/Filter'
import { FilterField } from '../../../Shared/domain/criteria/FilterField'
import { FilterOperator, Operator } from '../../../Shared/domain/criteria/FilterOperator'
import { FilterValue } from '../../../Shared/domain/criteria/FilterValue'
import { ADMIN_ROLE_ID } from '../../Role/domain/RoleOptions'
import { UserTypeEnum } from '../domain/valueObject/UserType'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type UserDto } from '../domain/entity/User.dto'
import { type UserRepository } from '../domain/Repository/UserRepository'
import { type ResponseService } from '../../../Shared/domain/ResponseType'

/**
 * @description Use case for retrieving User entities. Non-admin actors cannot list Admin accounts.
 */
export class UserFinderAll {
	private readonly userRepository: UserRepository

	constructor({ userRepository }: { userRepository: UserRepository }) {
		this.userRepository = userRepository
	}

	async run({ criteria, user }: { criteria: Criteria; user?: JwtPayloadUser }): Promise<ResponseService<UserDto>> {
		const isAdmin = !user || String(user.roleId) === String(ADMIN_ROLE_ID)
		const effectiveCriteria = isAdmin
			? criteria
			: criteria.withFilters([
					new Filter(
						new FilterField('roleId'),
						FilterOperator.fromValue(Operator.NOT_EQUAL),
						new FilterValue(ADMIN_ROLE_ID)
					)
				])

		const { data, total } = await this.userRepository.searchAll(effectiveCriteria)

		const usersDto: UserDto[] = data.map(userEntity => {
			return {
				id: userEntity.id,
				userName: userEntity.employee.userName,
				employee: userEntity.employee,
				role: userEntity.role,
				employeeId: userEntity.employeeId,
				roleId: userEntity.roleId,
				userType: userEntity.userType ?? UserTypeEnum.STAFF,
				status: userEntity.status,
				lastLoginAt: userEntity.lastLoginAt,
				lastLoginIp: userEntity.lastLoginIp,
				passwordChangeAt: userEntity.passwordChangeAt,
				passwordNeverExpires: userEntity.passwordNeverExpires
			}
		})

		return {
			data: usersDto,
			info: {
				total,
				page:
					effectiveCriteria.pageNumber === undefined ||
					effectiveCriteria.pageNumber === null ||
					effectiveCriteria.pageNumber === 0
						? 1
						: effectiveCriteria.pageNumber,
				totalPage: this.calcularPaginas(total, effectiveCriteria.pageSize)
			}
		}
	}

	calcularPaginas(totalElementos: number, pageSize?: number | null): number {
		// si el pageSize es null o 0, devuelve 1 pagina ya que esta devolviendo todos los elementos de la lista
		if (!pageSize || pageSize === 0) return 1
		// Calcula el número de páginas redondeando hacia arriba
		return Math.ceil(totalElementos / pageSize)
	}
}

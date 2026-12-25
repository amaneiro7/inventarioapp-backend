import { type Transaction } from 'sequelize'
import { UserModel } from './UserSchema'
import { UserStatusEnum } from '../../../domain/valueObject/UserStatus'
import { ADMIN_ROLE_ID } from '../../../../Role/domain/RoleOptions'
import { SequelizeCriteriaConverter } from '../../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
// import { UsersAssociation } from './UsersAssociation'
import { TimeTolive } from '../../../../../Shared/domain/CacheRepository'
import { type Primitives } from '../../../../../Shared/domain/value-object/Primitives'
import { type CacheService } from '../../../../../Shared/domain/CacheService'
import { type UserRepository } from '../../../domain/Repository/UserRepository'
import { type UserId } from '../../../domain/valueObject/UserId' // Corrected path for UserId
// import { type Criteria } from '../../../../../Shared/domain/criteria/Criteria'
// import { type ResponseDB } from '../../../../../Shared/domain/ResponseType'
import { User, UserPrimitives } from '../../../domain/entity/User.dto'
import { EmployeeId } from '../../../../../employee/Employee/domain/valueObject/EmployeeId'
import { Criteria } from '../../../../../Shared/domain/criteria/Criteria'
import { ResponseDB } from '../../../../../Shared/domain/ResponseType'
import { UsersAssociation } from './UsersAssociation'

/**
 * @description Sequelize implementation of the UserRepository.
 */
export class SequelizeUserRepository extends SequelizeCriteriaConverter implements UserRepository {
	private readonly cacheKeyPrefix = 'users'
	private readonly cache: CacheService

	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
	}

	async searchAll(criteria: Criteria): Promise<ResponseDB<User>> {
		const options = this.convert(criteria)
		const opt = UsersAssociation.converFilter(criteria, options)
		const cacheKey = `${this.cacheKeyPrefix}:lists:${criteria.hash()}`

		return this.cache.getCachedData<ResponseDB<User>>({
			cacheKey,
			ttl: TimeTolive.TOO_SHORT,
			fetchFunction: async () => {
				const { count, rows } = await UserModel.findAndCountAll(opt)
				return { total: count, data: rows.map(row => row.get({ plain: true }) as User) } as ResponseDB<User>
			}
		})
	}

	// Removed findByEmail as User entity no longer has an email field.
	// async findByEmail(userEmail: string): Promise<UserPrimitives | null> { ... }

	async searchByEmployeeId(employeeId: Primitives<EmployeeId>): Promise<User | null> {
		const cacheKey = `${this.cacheKeyPrefix}:employeeId:${employeeId}`

		return this.cache.getCachedData<User | null>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const user = await UserModel.findOne({
					where: { employeeId },
					include: [
						'role',
						{
							association: 'employee'
						}
					]
				}) // Include employee
				return user ? (user.get({ plain: true }) as User) : null
			}
		})
	}

	async findById(id: Primitives<UserId>): Promise<User | null> {
		const cacheKey = `${this.cacheKeyPrefix}:id:${id}`

		return this.cache.getCachedData<User | null>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const user = await UserModel.findByPk(id, {
					include: [
						'role',
						{
							association: 'employee',
							include: ['cargo', 'unidad'] // Include cargo and unidad associations
						}
					]
				}) // Include employee
				return user ? (user.get({ plain: true }) as User) : null
			}
		})
	}

	async save(payload: UserPrimitives, transaction?: Transaction): Promise<User> {
		// Paso 1: Realizar el upsert dentro de la transacción opcional.
		const [userInstance] = await UserModel.upsert(payload, { returning: true, transaction })

		// Paso 2: Invalidar caché selectivamente (listas + usuario afectado).
		await this.invalidateCache(payload)

		// Paso 3: Recargar asociaciones dentro de la misma transacción.
		const reloaded = await UserModel.findByPk(userInstance.id, {
			include: [
				'role',
				{
					association: 'employee',
					include: ['cargo', 'unidad']
				}
			],
			transaction
		})
		return (reloaded ? reloaded.get({ plain: true }) : userInstance.get({ plain: true })) as User
	}

	async countActiveAdmins(): Promise<number> {
		return UserModel.count({
			where: {
				roleId: ADMIN_ROLE_ID,
				status: UserStatusEnum.ACTIVE
			}
		})
	}

	async delete(id: Primitives<UserId>): Promise<void> {
		const userToRemove = await UserModel.findByPk(id)
		await UserModel.destroy({ where: { id } })
		if (userToRemove) {
			await this.invalidateCache(userToRemove.get({ plain: true }))
		}
	}

	private async invalidateCache(userData: Partial<UserPrimitives>): Promise<void> {
		const { id, employeeId } = userData
		const cacheKeysToRemove = [`${this.cacheKeyPrefix}:lists:*`]
		if (id) cacheKeysToRemove.push(`${this.cacheKeyPrefix}:id:${id}`)
		if (employeeId) cacheKeysToRemove.push(`${this.cacheKeyPrefix}:employeeId:${employeeId}`)

		await Promise.all(cacheKeysToRemove.map(key => this.cache.removeCachedData({ cacheKey: key })))
	}
}

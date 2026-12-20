import { Criteria } from '../../../Shared/domain/criteria/Criteria'
import { Filters } from '../../../Shared/domain/criteria/Filters'
import { Order } from '../../../Shared/domain/criteria/Order'
import { AccessPolicy } from '../domain/entity/AccessPolicy'
import { type AccessPolicyDto } from '../domain/entity/AccessPolicy.dto'
import { type AccessPolicyRepository } from '../domain/repository/AccessPolicyRepository'

interface Params {
	roleId?: AccessPolicyDto['roleId']
	cargoId?: AccessPolicyDto['cargoId']
	unidadId?: AccessPolicyDto['unidadId']
}

export interface AccessPolicyScope {
	permissionGroupIds: string[] | null
	allowedCategoryIds: string[] | null
}

export class AccessPolicyResolver {
	private readonly accessPolicyRepository: AccessPolicyRepository
	constructor({ accessPolicyRepository }: { accessPolicyRepository: AccessPolicyRepository }) {
		this.accessPolicyRepository = accessPolicyRepository
	}

	/**
	 * @description Resuelve los grupos de permisos y el alcance ABAC de categorías aplicables a un usuario.
	 */
	async resolveScope(params: Params): Promise<AccessPolicyScope> {
		const accessPolicies = await this.accessPolicyRepository.search(
			new Criteria(new Filters([]), Order.none(), 0, 0)
		)
		const allPolicies = accessPolicies.map(policy => {
			const { cargoId, id, name, permissionsGroups, priority, unidadId, roleId, allowedCategoryIds } = policy
			return AccessPolicy.fromPrimitives({
				id,
				name,
				roleId,
				cargoId,
				unidadId,
				permissionsGroups: permissionsGroups.map(group => group.id),
				priority,
				allowedCategoryIds: allowedCategoryIds ?? null
			})
		})

		const matchingPolicies = allPolicies.filter(policy => policy.matches(params))
		if (matchingPolicies.length === 0) {
			return {
				permissionGroupIds: null,
				allowedCategoryIds: null
			}
		}

		const permissionGroupIds = [...new Set(matchingPolicies.flatMap(policy => policy.permissionGroupValue))]
		const categoryRestrictedPolicies = matchingPolicies.filter(policy => policy.allowedCategoryIdsValue !== null)

		const allowedCategoryIds =
			categoryRestrictedPolicies.length === 0
				? null
				: [...new Set(categoryRestrictedPolicies.flatMap(policy => policy.allowedCategoryIdsValue ?? []))]

		return {
			permissionGroupIds,
			allowedCategoryIds
		}
	}

	/**
	 * Resuelve y acumula los IDs de los grupos de permisos para un usuario basándose en todas las políticas de acceso que coincidan.
	 */
	async run(params: Params): Promise<string[] | null> {
		const { permissionGroupIds } = await this.resolveScope(params)
		return permissionGroupIds
	}
}

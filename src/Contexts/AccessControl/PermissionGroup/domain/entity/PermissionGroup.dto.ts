import { type Primitives } from '../../../../Shared/domain/value-object/Primitives'
import { type PermissionGroupId } from '../valueObject/PermissionGroupId'
import { type PermissionGroupName } from '../valueObject/PermissionGroupName'

import { type PermissionId } from '../../../Permission/domain/valueObject/PermissionId'
import { type PermissionDto } from '../../../Permission/domain/entity/Permission.dto'
import { type PermissionGroupDescription } from './PermissionGroupDescription'

export type PermissionGroup = {
	id: Primitives<PermissionGroupId>
	name: Primitives<PermissionGroupName>
	description: Primitives<PermissionGroupDescription>
	version?: number
}

export type PermissionGroupParams = Omit<PermissionGroup, 'id' | 'version'> & {
	permissions?: Primitives<PermissionId>[]
	version?: number
}

export type PermissionGroupFields = keyof PermissionGroupParams

export type PermissionGroupPrimitives = PermissionGroup & {
	permissions: Primitives<PermissionId>[]
}

export type PermissionGroupDto = Omit<PermissionGroup, 'permissions'> & {
	permissions: PermissionDto[]
}

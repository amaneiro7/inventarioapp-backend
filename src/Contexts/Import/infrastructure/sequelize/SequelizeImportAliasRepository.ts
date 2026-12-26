import { sequelize } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { ImportAliasRepository } from '../../domain/ImportAliasRepository'
import { ImportAliasModel } from './ImportAliasSchema'
import type { ImportAliasDto, ImportAliasPrimitives } from '../../domain/ImportAlias.dto'
import type { ImportAliasEntityType } from '../../domain/ImportAliasEntityType'

export class SequelizeImportAliasRepository extends ImportAliasRepository {
	async findAll(entityType?: ImportAliasEntityType): Promise<ImportAliasDto[]> {
		const where = entityType ? { entityType } : undefined
		const rows = await ImportAliasModel.findAll({
			where,
			order: [
				['entityType', 'ASC'],
				['sourceValue', 'ASC']
			]
		})
		return rows.map(row => row.get({ plain: true }))
	}

	async upsertMany(aliases: ImportAliasPrimitives[]): Promise<ImportAliasDto[]> {
		if (aliases.length === 0) return []

		const results: ImportAliasDto[] = []
		await sequelize.transaction(async transaction => {
			for (const alias of aliases) {
				const existing = await ImportAliasModel.findOne({
					where: {
						entityType: alias.entityType,
						normalizedSource: alias.normalizedSource
					},
					transaction
				})

				if (existing) {
					await existing.update(
						{
							sourceValue: alias.sourceValue,
							targetId: alias.targetId,
							createdBy: alias.createdBy
						},
						{ transaction }
					)
					results.push(existing.get({ plain: true }))
				} else {
					const created = await ImportAliasModel.create(alias, { transaction })
					results.push(created.get({ plain: true }))
				}
			}
		})

		return results
	}

	async delete(id: string): Promise<boolean> {
		const deletedCount = await ImportAliasModel.destroy({ where: { id } })
		return deletedCount > 0
	}
}

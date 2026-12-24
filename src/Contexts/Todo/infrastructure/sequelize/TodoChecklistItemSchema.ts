import { DataTypes, Model, type Sequelize } from 'sequelize'
import { type SequelizeModels } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import { type TodoChecklistItemPrimitives } from '../../domain/entity/Todo.dto'

export class TodoChecklistItemModel extends Model<TodoChecklistItemPrimitives> implements TodoChecklistItemPrimitives {
	declare id: string
	declare todoId: string
	declare label: string
	declare isCompleted: boolean
	declare position: number
	declare completedByUserId: string | null
	declare completedAt: Date | null
	declare readonly createdAt: Date
	declare readonly updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Task, { as: 'todo', foreignKey: 'todoId' })
		this.belongsTo(models.User, { as: 'completedByUser', foreignKey: 'completedByUserId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				todoId: { type: DataTypes.UUID, allowNull: false },
				label: { type: DataTypes.TEXT, allowNull: false },
				isCompleted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
				position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
				completedByUserId: { type: DataTypes.UUID, allowNull: true },
				completedAt: { type: DataTypes.DATE, allowNull: true }
			},
			{
				modelName: 'TodoChecklistItem',
				tableName: 'todo_checklist_items',
				timestamps: true,
				underscored: true,
				sequelize,
				indexes: [{ fields: ['todo_id', 'position'] }]
			}
		)
	}
}

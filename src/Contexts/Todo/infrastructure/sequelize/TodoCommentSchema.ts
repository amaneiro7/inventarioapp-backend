import { DataTypes, Model, type Sequelize } from 'sequelize'
import { type SequelizeModels } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import { type TodoCommentPrimitives } from '../../domain/entity/Todo.dto'

export class TodoCommentModel extends Model<TodoCommentPrimitives> implements TodoCommentPrimitives {
	declare id: string
	declare todoId: string
	declare authorUserId: string
	declare body: string
	declare isEncrypted: boolean
	declare readonly createdAt: Date
	declare readonly updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Task, { as: 'todo', foreignKey: 'todoId' })
		this.belongsTo(models.User, { as: 'author', foreignKey: 'authorUserId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				todoId: { type: DataTypes.UUID, allowNull: false },
				authorUserId: { type: DataTypes.UUID, allowNull: false },
				body: { type: DataTypes.TEXT, allowNull: false },
				isEncrypted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false }
			},
			{
				modelName: 'TodoComment',
				tableName: 'todo_comments',
				timestamps: true,
				underscored: true,
				sequelize,
				indexes: [{ fields: ['todo_id', 'created_at'] }]
			}
		)
	}
}

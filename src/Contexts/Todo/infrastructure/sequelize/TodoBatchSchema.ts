import { DataTypes, Model, type Sequelize } from 'sequelize'
import { type SequelizeModels } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import { type TodoBatchPrimitives, type TodoBatchSourceType } from '../../domain/entity/Todo.dto'

export class TodoBatchModel extends Model<TodoBatchPrimitives> implements TodoBatchPrimitives {
	declare id: string
	declare name: string
	declare description: string | null
	declare sourceType: TodoBatchSourceType
	declare totalTasks: number
	declare createdBy: string
	declare unidadId: string | null
	declare readonly createdAt: Date
	declare readonly updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.User, { as: 'creator', foreignKey: 'createdBy' })
		this.belongsTo(models.Unidad, { as: 'unidad', foreignKey: 'unidadId' })
		this.hasMany(models.Task, { as: 'tasks', foreignKey: 'batchId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				name: { type: DataTypes.STRING(180), allowNull: false },
				description: { type: DataTypes.TEXT, allowNull: true },
				sourceType: { type: DataTypes.STRING(30), allowNull: false, defaultValue: 'DEVICES' },
				totalTasks: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
				createdBy: { type: DataTypes.UUID, allowNull: false },
				unidadId: { type: DataTypes.UUID, allowNull: true }
			},
			{
				modelName: 'TodoBatch',
				tableName: 'todo_batches',
				timestamps: true,
				underscored: true,
				sequelize
			}
		)
	}
}

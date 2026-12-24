import { DataTypes, Model, type Sequelize } from 'sequelize'
import { type SequelizeModels } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import { type TodoPrimitives } from '../../domain/entity/Todo.dto'
import { TaskStatusEnum } from '../../domain/valueObject/TaskStatus'
import { TaskVisibilityEnum } from '../../domain/valueObject/TaskVisibility'
import { TaskPriorityEnum } from '../../domain/valueObject/TaskPriority'

export class TaskModel extends Model<TodoPrimitives> implements TodoPrimitives {
	declare id: string
	declare title: string
	declare description: string
	declare parentId: string | null
	declare batchId: string | null
	declare status: TaskStatusEnum
	declare visibility: TaskVisibilityEnum
	declare priority: TaskPriorityEnum
	declare dueDate: Date | null
	declare unidadId: string | null
	declare createdBy: string
	declare assignedTo: string | null
	declare deviceId: string | null
	declare locationId: string | null
	declare employeeId: string | null
	declare isEncrypted: boolean
	declare version: number
	declare readonly createdAt: Date
	declare readonly updatedAt: Date
	declare readonly deletedAt: Date | null

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.User, { as: 'creator', foreignKey: 'createdBy' })
		this.belongsTo(models.User, { as: 'assignedUser', foreignKey: 'assignedTo' })
		this.belongsTo(models.Unidad, { as: 'unidad', foreignKey: 'unidadId' })
		this.belongsTo(models.Device, { as: 'device', foreignKey: 'deviceId' })
		this.belongsTo(models.Location, { as: 'location', foreignKey: 'locationId' })
		this.belongsTo(models.Employee, { as: 'employee', foreignKey: 'employeeId' })
		this.belongsTo(models.TodoBatch, { as: 'batch', foreignKey: 'batchId' })
		this.belongsTo(models.Task, { as: 'parentTask', foreignKey: 'parentId' })
		this.hasMany(models.Task, { as: 'subtasks', foreignKey: 'parentId' })
		this.hasMany(models.TodoChecklistItem, { as: 'checklistItems', foreignKey: 'todoId' })
		this.hasMany(models.TodoComment, { as: 'comments', foreignKey: 'todoId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				title: { type: DataTypes.TEXT, allowNull: false },
				description: { type: DataTypes.TEXT, allowNull: false },
				parentId: { type: DataTypes.UUID, allowNull: true, field: 'parent_id' },
				batchId: { type: DataTypes.UUID, allowNull: true, field: 'batch_id' },
				status: { type: DataTypes.STRING(30), allowNull: false, defaultValue: TaskStatusEnum.PENDING },
				visibility: { type: DataTypes.STRING(30), allowNull: false, defaultValue: TaskVisibilityEnum.PRIVATE },
				priority: { type: DataTypes.STRING(20), allowNull: false, defaultValue: TaskPriorityEnum.MEDIUM },
				dueDate: { type: DataTypes.DATE, allowNull: true, field: 'due_date' },
				unidadId: { type: DataTypes.UUID, allowNull: true, field: 'unidad_id' },
				createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
				assignedTo: { type: DataTypes.UUID, allowNull: true, field: 'assigned_to' },
				deviceId: { type: DataTypes.UUID, allowNull: true, field: 'device_id' },
				locationId: { type: DataTypes.UUID, allowNull: true, field: 'location_id' },
				employeeId: { type: DataTypes.UUID, allowNull: true, field: 'employee_id' },
				isEncrypted: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'is_encrypted' },
				version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }
			},
			{
				modelName: 'Task',
				tableName: 'tasks',
				paranoid: true,
				deletedAt: 'deleted_at',
				timestamps: true,
				underscored: true,
				sequelize,
				indexes: [
					{ fields: ['created_by'] },
					{ fields: ['assigned_to'] },
					{ fields: ['unidad_id'] },
					{ fields: ['status', 'visibility'] },
					{ fields: ['batch_id'] },
					{ fields: ['device_id'] },
					{ fields: ['due_date'] }
				]
			}
		)
	}
}

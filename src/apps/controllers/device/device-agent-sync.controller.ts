import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type {
	AgentInventorySyncPayload,
	DeviceAgentSync
} from '../../../Contexts/Device/Device/application/DeviceAgentSync'
import type { Controller } from '../controller'

export class DeviceAgentSyncPostController implements Controller {
	private readonly deviceAgentSync: DeviceAgentSync

	constructor({ deviceAgentSync }: { deviceAgentSync: DeviceAgentSync }) {
		this.deviceAgentSync = deviceAgentSync
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const payload = req.body as AgentInventorySyncPayload
			const result = await this.deviceAgentSync.run(payload)
			res.status(httpStatus[200].statusCode).json(result)
		} catch (error) {
			next(error)
		}
	}
}

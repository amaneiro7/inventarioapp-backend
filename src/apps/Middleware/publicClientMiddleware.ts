import { timingSafeEqual } from 'node:crypto'
import type { Request, Response, NextFunction } from 'express'
import { Op } from 'sequelize'
import { config } from '../../Contexts/Shared/infrastructure/config'
import { ForbiddenError } from '../../Contexts/Shared/domain/errors/ForbiddenError'
import { LocationModel } from '../../Contexts/Location/Location/infrastructure/sequelize/LocationSchema'
import {
	getTrustedClientIp,
	ipMatchesCidrOrSubnet,
	isLoopbackIp,
	isPrivateOrLoopbackIp
} from '../../Contexts/Shared/infrastructure/utils/networkRange'

const LOCATION_SUBNETS_CACHE_TTL_MS = 5 * 60 * 1000

function safeEqual(a: string, b: string): boolean {
	const bufA = Buffer.from(a, 'utf8')
	const bufB = Buffer.from(b, 'utf8')
	if (bufA.length !== bufB.length) {
		return false
	}
	return timingSafeEqual(bufA, bufB)
}

export interface PublicClientMiddlewareOptions {
	clientId?: string
	restrictToPrivateNetwork?: boolean
	strictLocationSubnets?: boolean
	extraCidrs?: string[]
	loadLocationSubnets?: () => Promise<string[]>
	cacheTtlMs?: number
}

async function defaultLoadLocationSubnets(): Promise<string[]> {
	const rows = await LocationModel.findAll({
		attributes: ['subnet'],
		where: { subnet: { [Op.ne]: null } },
		raw: true
	})
	return rows.map(row => row.subnet).filter((subnet): subnet is string => typeof subnet === 'string' && subnet !== '')
}

export function createPublicClientMiddleware(options: PublicClientMiddlewareOptions = {}) {
	let cachedSubnets: string[] = []
	let cacheExpiresAt = 0

	const loadSubnets = async (): Promise<string[]> => {
		const ttl = options.cacheTtlMs ?? LOCATION_SUBNETS_CACHE_TTL_MS
		const now = Date.now()
		if (cachedSubnets.length > 0 && now < cacheExpiresAt) {
			return cachedSubnets
		}
		const loader = options.loadLocationSubnets ?? defaultLoadLocationSubnets
		cachedSubnets = await loader()
		cacheExpiresAt = now + ttl
		return cachedSubnets
	}

	return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
		try {
			const expectedClientId = options.clientId ?? config.publicSignature.clientId
			const clientId = req.header('x-client-id')

			if (!clientId || !expectedClientId || !safeEqual(clientId, expectedClientId)) {
				next(new ForbiddenError('Acceso denegado: Identificador de cliente inválido o ausente.'))
				return
			}

			const restrictToPrivateNetwork =
				options.restrictToPrivateNetwork ?? config.publicSignature.restrictToPrivateNetwork
			const strictLocationSubnets = options.strictLocationSubnets ?? config.publicSignature.strictLocationSubnets
			const extraCidrs = options.extraCidrs ?? config.publicSignature.extraCidrs

			if (restrictToPrivateNetwork || strictLocationSubnets) {
				const clientIp = getTrustedClientIp(req)
				if (!clientIp) {
					next(new ForbiddenError('Acceso denegado: No se pudo verificar la dirección IP de origen.'))
					return
				}

				const matchesExtra = extraCidrs.some(cidr => ipMatchesCidrOrSubnet(clientIp, cidr, 32))

				if (restrictToPrivateNetwork && !isPrivateOrLoopbackIp(clientIp) && !matchesExtra) {
					next(new ForbiddenError('Acceso denegado: Este recurso solo está disponible desde la red interna.'))
					return
				}

				if (strictLocationSubnets && !isLoopbackIp(clientIp) && !matchesExtra) {
					const subnets = await loadSubnets()
					const matchesLocation = subnets.some(subnet => ipMatchesCidrOrSubnet(clientIp, subnet, 24))
					if (!matchesLocation) {
						next(
							new ForbiddenError(
								'Acceso denegado: La dirección IP no pertenece a una subred corporativa registrada.'
							)
						)
						return
					}
				}
			}

			next()
		} catch (error) {
			next(error)
		}
	}
}

export const publicClientMiddleware = createPublicClientMiddleware()

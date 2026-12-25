import swaggerJsdoc from 'swagger-jsdoc'
import { config } from '../../Contexts/Shared/infrastructure/config'

const isProduction = config.isProd

/**
 * @description Options for `swagger-jsdoc` to generate Swagger documentation from JSDoc comments.
 */
const options: swaggerJsdoc.Options = {
	definition: {
		openapi: '3.0.0',
		info: {
			title: 'Inventario App API',
			version: '3.0.0',
			description:
				'API para la gestión de inventarios de equipos, monitoreo de infraestructura y personal de la empresa.'
		},
		servers: [
			{
				url: config.baseApiUrl,
				description: 'Servidor actual (relativo al host)'
			},
			{
				url: `http://localhost:${config.port}${config.baseApiUrl}`,
				description: 'Servidor de desarrollo (HTTP)'
			},
			{
				url: `https://localhost:${config.port}${config.baseApiUrl}`,
				description: 'Servidor de desarrollo (HTTPS)'
			}
		],
		components: {
			securitySchemes: {
				bearerAuth: {
					type: 'http',
					scheme: 'bearer',
					bearerFormat: 'JWT',
					description: 'Autenticación JWT con token Bearer'
				}
			},
			schemas: {
				UserLogin: {
					type: 'object',
					properties: {
						email: {
							type: 'string',
							description: 'Correo electrónico del usuario.',
							example: 'test@example.com'
						},
						password: {
							type: 'string',
							description: 'Contraseña del usuario.',
							example: 'password123'
						}
					}
				},
				UserRegister: {
					type: 'object',
					properties: {
						email: {
							type: 'string',
							format: 'email',
							description: 'Correo electrónico del nuevo usuario.',
							example: 'nuevo.usuario@example.com'
						},
						password: {
							type: 'string',
							format: 'password',
							description: 'Contraseña del nuevo usuario.',
							example: 'passwordSegura123'
						},
						name: {
							type: 'string',
							description: 'Nombre del nuevo usuario.',
							example: 'Juan'
						},
						lastName: {
							type: 'string',
							description: 'Apellido del nuevo usuario.',
							example: 'Pérez'
						},
						roleId: {
							type: 'string',
							description: 'ID del rol asignado al usuario.',
							example: '123e4567-e89b-12d3-a456-426614174000'
						}
					}
				},
				UserUpdate: {
					type: 'object',
					properties: {
						id: {
							type: 'string',
							description: 'ID del usuario a actualizar.',
							example: '123e4567-e89b-12d3-a456-426614174000'
						},
						payload: {
							type: 'object',
							properties: {
								name: {
									type: 'string',
									description: 'Nuevo nombre del usuario.',
									example: 'Juan Carlos'
								},
								lastName: {
									type: 'string',
									description: 'Nuevo apellido del usuario.',
									example: 'González'
								},
								email: {
									type: 'string',
									format: 'email',
									description: 'Nuevo correo electrónico del usuario.',
									example: 'juan.gonzalez@example.com'
								}
							}
						}
					}
				},
				UserChangePassword: {
					type: 'object',
					properties: {
						password: {
							type: 'string',
							format: 'password',
							description: 'Contraseña actual del usuario.',
							example: 'passwordActual'
						},
						newPassword: {
							type: 'string',
							format: 'password',
							description: 'Nueva contraseña para el usuario.',
							example: 'nuevaPasswordSegura'
						},
						reTypePassword: {
							type: 'string',
							format: 'password',
							description: 'Repetir nueva contraseña.',
							example: 'nuevaPasswordSegura'
						}
					}
				},
				UserResetPassword: {
					type: 'object',
					properties: {
						id: {
							type: 'string',
							description: 'ID del usuario cuya contraseña se va a restablecer.',
							example: '123e4567-e89b-12d3-a456-426614174000'
						}
					}
				},
				Brand: {
					type: 'object',
					properties: {
						name: {
							type: 'string',
							description: 'Nombre de la marca.',
							example: 'HP'
						}
					}
				},
				Permission: {
					type: 'object',
					properties: {
						name: {
							type: 'string',
							description: 'Nombre único del permiso (ej. users.create, devices.read).',
							example: 'users.create'
						}
					},
					required: ['name']
				},
				PermissionGroupCreate: {
					type: 'object',
					properties: {
						name: {
							type: 'string',
							description: 'Nombre único del grupo de permisos.',
							example: 'Administradores'
						},
						permissions: {
							type: 'array',
							items: {
								type: 'string',
								format: 'uuid'
							},
							description: 'Lista opcional de IDs de permisos para asignar inicialmente al grupo.',
							example: ['d8b9b9a0-5b9a-4b0f-8b0a-9b0a9b0a9b0a', 'e8b9b9a0-5b9a-4b0f-8b0a-9b0a9b0a9b0b']
						}
					},
					required: ['name']
				},
				PermissionGroupUpdate: {
					type: 'object',
					properties: {
						name: {
							type: 'string',
							description: 'Nuevo nombre opcional para el grupo de permisos.',
							example: 'Super Administradores'
						},
						permissionsToAdd: {
							type: 'array',
							items: { type: 'string', format: 'uuid' },
							description: 'Lista opcional de IDs de permisos para añadir al grupo.'
						},
						permissionsToRevoke: {
							type: 'array',
							items: { type: 'string', format: 'uuid' },
							description: 'Lista opcional de IDs de permisos para revocar del grupo.'
						}
					},
					description: 'Al menos una de las propiedades debe ser proporcionada para la actualización.'
				},
				AccessPolicyCreate: {
					type: 'object',
					properties: {
						name: { type: 'string', example: 'Administración Completa' },
						roleId: { type: 'integer', nullable: true, example: 1 },
						cargoId: { type: 'string', format: 'uuid', nullable: true },
						unidadId: { type: 'string', format: 'uuid', nullable: true },
						priority: { type: 'integer', example: 10 },
						permissionGroupIds: {
							type: 'array',
							items: { type: 'string', format: 'uuid' }
						},
						allowedCategoryIds: {
							type: 'array',
							nullable: true,
							items: { type: 'string' },
							description: 'IDs de categorías permitidas (ABAC); null implica acceso a todas.'
						}
					},
					required: ['name', 'priority', 'permissionGroupIds']
				},
				AccessPolicyUpdate: {
					type: 'object',
					properties: {
						name: { type: 'string' },
						roleId: { type: 'integer', nullable: true },
						cargoId: { type: 'string', format: 'uuid', nullable: true },
						unidadId: { type: 'string', format: 'uuid', nullable: true },
						priority: { type: 'integer' },
						permissionGroupIds: {
							type: 'array',
							items: { type: 'string', format: 'uuid' }
						},
						allowedCategoryIds: {
							type: 'array',
							nullable: true,
							items: { type: 'string' }
						},
						version: {
							type: 'integer',
							minimum: 0,
							description: 'Versión actual para control de concurrencia optimista.'
						}
					}
				},
				Device: {
					type: 'object',
					properties: {
						id: {
							type: 'string',
							format: 'uuid'
						},
						serial: {
							type: 'string',
							nullable: true
						},
						activo: {
							type: 'string',
							nullable: true
						},
						statusId: {
							type: 'string',
							example: '1'
						},
						categoryId: {
							type: 'string',
							example: '1'
						},
						brandId: {
							type: 'string',
							format: 'uuid'
						},
						modelId: {
							type: 'string',
							format: 'uuid'
						},
						employeeId: {
							type: 'string',
							format: 'uuid',
							nullable: true
						},
						locationId: {
							type: 'string',
							format: 'uuid',
							nullable: true
						},
						observation: {
							type: 'string',
							nullable: true
						},
						stockNumber: {
							type: 'string',
							nullable: true
						},
						parentDeviceId: {
							type: 'string',
							format: 'uuid',
							nullable: true,
							description:
								'ID de la computadora padre (cuando el dispositivo es un periférico asignado a una PC).'
						},
						peripheralIds: {
							type: 'array',
							items: {
								type: 'string',
								format: 'uuid'
							},
							description:
								'Lista de IDs de periféricos asignados al dispositivo padre (solo aplicable a computadoras).'
						},
						version: {
							type: 'integer',
							minimum: 0,
							description: 'Versión actual para control de concurrencia optimista.'
						}
					}
				},
				Employee: {
					type: 'object',
					properties: {
						name: {
							type: 'string'
						},
						lastName: {
							type: 'string'
						},
						email: {
							type: 'string',
							format: 'email'
						},
						phone: {
							type: 'string'
						},
						cargoId: {
							type: 'string',
							format: 'uuid'
						},
						departamentoId: {
							type: 'string',
							format: 'uuid'
						},
						version: {
							type: 'integer',
							minimum: 0,
							description: 'Versión actual para control de concurrencia optimista.'
						}
					}
				},
				Unidad: {
					type: 'object',
					properties: {
						name: {
							type: 'string',
							example: 'Gerencia de Tecnología'
						},
						tipoUnidad: {
							type: 'string',
							example: 'Gerencia'
						},
						level: {
							type: 'integer',
							example: 1
						},
						centroDeCosto: {
							type: 'string',
							nullable: true,
							example: 'CC-100'
						},
						codigoInterno: {
							type: 'string',
							nullable: true,
							example: 'COD-001'
						},
						isUnitActive: {
							type: 'boolean',
							example: true
						},
						parentId: {
							type: 'string',
							format: 'uuid',
							nullable: true,
							example: null
						},
						cargos: {
							type: 'array',
							items: {
								type: 'string',
								format: 'uuid'
							},
							example: ['d8b9b9a0-5b9a-4b0f-8b0a-9b0a9b0a9b0a']
						}
					},
					required: ['name', 'level']
				},
				ModelSeries: {
					type: 'object',
					properties: {
						name: {
							type: 'string',
							example: 'Latitude 7420'
						},
						brandId: {
							type: 'string',
							format: 'uuid'
						},
						categoryId: {
							type: 'string',
							format: 'uuid'
						}
					}
				},
				Location: {
					type: 'object',
					properties: {
						name: {
							type: 'string'
						},
						address: {
							type: 'string'
						},
						siteId: {
							type: 'string',
							format: 'uuid'
						},
						version: {
							type: 'integer',
							minimum: 0,
							description: 'Versión actual para control de concurrencia optimista.'
						}
					}
				},
				City: {
					type: 'object',
					properties: {
						name: {
							type: 'string',
							example: 'Caracas'
						},
						stateId: {
							type: 'string',
							format: 'uuid'
						}
					}
				},
				Site: {
					type: 'object',
					properties: {
						name: {
							type: 'string',
							example: 'Agencia Principal'
						},
						address: {
							type: 'string',
							example: 'Av. Principal El Rosal'
						},
						cityId: {
							type: 'string',
							format: 'uuid'
						},
						latitude: {
							type: 'number',
							nullable: true,
							minimum: -90,
							maximum: 90,
							example: 10.491016
						},
						longitude: {
							type: 'number',
							nullable: true,
							minimum: -180,
							maximum: 180,
							example: -66.863274
						}
					}
				},
				Processor: {
					type: 'object',
					properties: {
						name: {
							type: 'string',
							example: 'Intel Core i7-10700K'
						},
						socketId: {
							type: 'string',
							format: 'uuid'
						}
					}
				},
				GenericName: {
					type: 'object',
					properties: {
						name: {
							type: 'string'
						}
					}
				},
				MigrationRule: {
					type: 'object',
					properties: {
						minRamGb: { type: 'integer', example: 8 },
						minDiskGb: { type: 'integer', example: 256 },
						isActive: { type: 'boolean', example: true },
						approvedProcessors: {
							type: 'array',
							items: { type: 'string', format: 'uuid' }
						},
						approvedOperatingSystems: {
							type: 'array',
							items: { type: 'string' }
						}
					},
					required: ['minRamGb', 'minDiskGb', 'approvedProcessors', 'approvedOperatingSystems']
				},
				Shipment: {
					type: 'object',
					properties: {
						origin: { type: 'string', format: 'uuid' },
						destination: { type: 'string', format: 'uuid' },
						shipmentDate: { type: 'string', format: 'date-time' },
						deliveryDate: { type: 'string', format: 'date-time', nullable: true },
						receivedBy: { type: 'string', format: 'uuid', nullable: true },
						trackingNumber: { type: 'string', nullable: true },
						observation: { type: 'string', nullable: true },
						status: { type: 'string', example: 'pending' },
						reason: { type: 'string', example: 'assignment' },
						deviceIds: {
							type: 'array',
							items: { type: 'string', format: 'uuid' }
						}
					},
					required: ['origin', 'destination', 'shipmentDate', 'status', 'reason', 'deviceIds']
				},
				UptimeInterval: {
					type: 'object',
					properties: {
						id: {
							type: 'string',
							format: 'uuid'
						},
						status: {
							type: 'string',
							enum: ['online', 'offline', 'not available', 'hostname mismatch'],
							example: 'offline'
						},
						startedAt: {
							type: 'string',
							format: 'date-time',
							example: '2026-12-04T10:15:00.000Z'
						},
						endedAt: {
							type: 'string',
							format: 'date-time',
							nullable: true,
							example: '2026-12-04T10:45:00.000Z'
						},
						durationSeconds: {
							type: 'integer',
							nullable: true,
							example: 1800
						},
						closeReason: {
							type: 'string',
							nullable: true,
							enum: ['status_change', 'schedule_end', 'worker_shutdown', 'stale_recovery'],
							example: 'status_change'
						}
					}
				},
				UptimeSummary: {
					type: 'object',
					properties: {
						targetId: {
							type: 'string',
							format: 'uuid'
						},
						from: {
							type: 'string',
							format: 'date-time'
						},
						to: {
							type: 'string',
							format: 'date-time'
						},
						uptimePercentage: {
							type: 'number',
							format: 'float',
							example: 99.42
						},
						totalOnlineSeconds: {
							type: 'integer',
							example: 2577600
						},
						totalOfflineSeconds: {
							type: 'integer',
							example: 14400
						},
						totalMonitoredSeconds: {
							type: 'integer',
							example: 2592000
						},
						outagesCount: {
							type: 'integer',
							example: 2
						},
						outages: {
							type: 'array',
							items: {
								$ref: '#/components/schemas/UptimeInterval'
							}
						}
					}
				}
			}
		},
		security: [
			{
				bearerAuth: []
			}
		]
	},
	apis: isProduction
		? ['./dist/src/apps/routes/**/*.route.js', './dist/src/apps/controllers/**/*.js']
		: ['./src/apps/routes/**/*.route.ts', './src/apps/controllers/**/*.ts'] // Rutas a los archivos con comentarios JSDoc
}

/**
 * @description The generated Swagger documentation object.
 */
export const swaggerSpec = swaggerJsdoc(options)

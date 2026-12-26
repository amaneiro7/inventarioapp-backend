'use strict'

const crypto = require('node:crypto')

const DEFAULT_CATALOG = [
	{
		code: 'TI',
		name: 'Tecnología TI',
		description: 'Atención de computadoras, laptops, periféricos, software corporativo y correo.',
		icon: 'monitor',
		sortOrder: 1,
		categories: [
			{
				name: 'Equipos y Periféricos',
				description: 'Fallas o solicitudes relacionadas con hardware asignado.',
				sortOrder: 1,
				templates: [
					{
						name: 'Falla de computadora o laptop',
						description: 'El equipo no enciende, está lento o presenta fallas de hardware.',
						type: 'INCIDENT',
						defaultPriority: 'HIGH',
						firstResponseMinutes: 60,
						resolutionMinutes: 480,
						routingMode: 'BY_REGION',
						allowFirstContactResolution: false,
						requiresApproval: false,
						approverStrategy: null,
						visibilityScope: 'ALL_USERS',
						requiresDevice: true,
						requiresLocation: true,
						defaultChecklist: ['Verificar síntomas reportados', 'Revisar hardware', 'Documentar solución']
					},
					{
						name: 'Falla de impresora o escáner',
						description: 'Problemas de impresión, configuración de papel o escaneo.',
						type: 'INCIDENT',
						defaultPriority: 'MEDIUM',
						firstResponseMinutes: 120,
						resolutionMinutes: 540,
						routingMode: 'BY_REGION',
						allowFirstContactResolution: true,
						requiresApproval: false,
						approverStrategy: null,
						visibilityScope: 'ALL_USERS',
						requiresDevice: true,
						requiresLocation: true,
						defaultChecklist: ['Verificar conexión y cola de impresión', 'Aplicar configuración o driver']
					}
				]
			},
			{
				name: 'Software y Correo',
				description: 'Instalación de programas, licencias y soporte de correo corporativo.',
				sortOrder: 2,
				templates: [
					{
						name: 'Instalación de software corporativo (Office / estándar)',
						description: 'Solicitud de instalación o actualización de software en equipo asignado.',
						type: 'REQUEST',
						defaultPriority: 'MEDIUM',
						firstResponseMinutes: 240,
						resolutionMinutes: 1080,
						routingMode: 'BY_REGION',
						allowFirstContactResolution: false,
						requiresApproval: false,
						approverStrategy: null,
						visibilityScope: 'ALL_USERS',
						requiresDevice: true,
						requiresLocation: true,
						defaultChecklist: [
							'Validar licencia/perfil estándar',
							'Instalar software',
							'Confirmar con usuario'
						]
					},
					{
						name: 'Soporte rápido de correo o aplicación',
						description: 'Respaldo, dudas operativas o configuración rápida de correo.',
						type: 'REQUEST',
						defaultPriority: 'LOW',
						firstResponseMinutes: 120,
						resolutionMinutes: 540,
						routingMode: 'BY_REGION',
						allowFirstContactResolution: true,
						requiresApproval: false,
						approverStrategy: null,
						visibilityScope: 'ALL_USERS',
						requiresDevice: false,
						requiresLocation: true,
						defaultChecklist: ['Atender requerimiento', 'Verificar acceso del usuario']
					}
				]
			},
			{
				name: 'Movimientos de Personal (Seguridad)',
				description: 'Plantillas restringidas para preparación de equipos por ingresos y traslados.',
				sortOrder: 3,
				templates: [
					{
						name: 'Preparación de equipo por nuevo ingreso',
						description: 'Configuración inicial de equipo y perfil estándar para un nuevo empleado.',
						type: 'REQUEST',
						defaultPriority: 'MEDIUM',
						firstResponseMinutes: 240,
						resolutionMinutes: 1620,
						routingMode: 'BY_REGION',
						allowFirstContactResolution: false,
						requiresApproval: false,
						approverStrategy: null,
						visibilityScope: 'RESTRICTED_UNITS',
						requiresDevice: false,
						requiresLocation: true,
						defaultChecklist: ['Validar cargo y ubicación', 'Aplicar perfil de software', 'Entregar equipo']
					},
					{
						name: 'Traslado de empleado / reconfiguración',
						description: 'Actualización de ubicación, equipo o perfil por traslado interno.',
						type: 'REQUEST',
						defaultPriority: 'MEDIUM',
						firstResponseMinutes: 240,
						resolutionMinutes: 1080,
						routingMode: 'BY_REGION',
						allowFirstContactResolution: false,
						requiresApproval: false,
						approverStrategy: null,
						visibilityScope: 'RESTRICTED_UNITS',
						requiresDevice: false,
						requiresLocation: true,
						defaultChecklist: ['Confirmar sede destino', 'Actualizar asignación de equipo']
					}
				]
			}
		]
	},
	{
		code: 'RED',
		name: 'Redes y Comunicaciones',
		description: 'Conectividad, enlaces ISP, puntos de red y telefonía.',
		icon: 'wifi',
		sortOrder: 2,
		categories: [
			{
				name: 'Conectividad',
				description: 'Caídas de enlace, lentitud o fallas en puntos de red.',
				sortOrder: 1,
				templates: [
					{
						name: 'Falla de red o caída de enlace',
						description: 'Pérdida de conectividad LAN, WiFi o enlace principal/respaldo.',
						type: 'INCIDENT',
						defaultPriority: 'CRITICAL',
						firstResponseMinutes: 30,
						resolutionMinutes: 240,
						routingMode: 'FIXED_UNIT',
						allowFirstContactResolution: false,
						requiresApproval: false,
						approverStrategy: null,
						visibilityScope: 'ALL_USERS',
						requiresDevice: false,
						requiresLocation: true,
						defaultChecklist: [
							'Validar estado de enlace ISP',
							'Revisar switch/router local',
							'Confirmar restablecimiento'
						]
					},
					{
						name: 'Habilitación de punto de red',
						description: 'Solicitud de activación o revisión de punto de datos.',
						type: 'REQUEST',
						defaultPriority: 'MEDIUM',
						firstResponseMinutes: 240,
						resolutionMinutes: 1080,
						routingMode: 'FIXED_UNIT',
						allowFirstContactResolution: false,
						requiresApproval: false,
						approverStrategy: null,
						visibilityScope: 'ALL_USERS',
						requiresDevice: false,
						requiresLocation: true,
						defaultChecklist: ['Identificar jack/puerto', 'Validar VLAN y enlace']
					}
				]
			}
		]
	},
	{
		code: 'SG',
		name: 'Servicios Generales',
		description: 'Mantenimiento de infraestructura, iluminación, plomería, climatización y mobiliario.',
		icon: 'building',
		sortOrder: 3,
		categories: [
			{
				name: 'Infraestructura',
				description: 'Luminarias, baños, plomería y aire acondicionado.',
				sortOrder: 1,
				templates: [
					{
						name: 'Falla de iluminación o electricidad',
						description: 'Bombillos quemados, lámparas apagadas o tomas eléctricas sin corriente.',
						type: 'INCIDENT',
						defaultPriority: 'MEDIUM',
						firstResponseMinutes: 240,
						resolutionMinutes: 1080,
						routingMode: 'FIXED_UNIT',
						allowFirstContactResolution: false,
						requiresApproval: false,
						approverStrategy: null,
						visibilityScope: 'ALL_USERS',
						requiresDevice: false,
						requiresLocation: true,
						defaultChecklist: ['Inspeccionar área', 'Reparar o reemplazar componente']
					},
					{
						name: 'Falla en baños o plomería',
						description: 'Fugas de agua, sanitarios, lavamanos o drenajes en mal estado.',
						type: 'INCIDENT',
						defaultPriority: 'HIGH',
						firstResponseMinutes: 120,
						resolutionMinutes: 540,
						routingMode: 'FIXED_UNIT',
						allowFirstContactResolution: false,
						requiresApproval: false,
						approverStrategy: null,
						visibilityScope: 'ALL_USERS',
						requiresDevice: false,
						requiresLocation: true,
						defaultChecklist: ['Evaluar fuga o avería', 'Ejecutar reparación']
					}
				]
			},
			{
				name: 'Mobiliario',
				description: 'Solicitudes y reparaciones de escritorios, sillas y archivadores.',
				sortOrder: 2,
				templates: [
					{
						name: 'Solicitud o reemplazo de mobiliario',
						description:
							'Requerimiento de silla ergonómica, escritorio o mueble nuevo (requiere aprobación).',
						type: 'REQUEST',
						defaultPriority: 'LOW',
						firstResponseMinutes: 540,
						resolutionMinutes: 2700,
						routingMode: 'FIXED_UNIT',
						allowFirstContactResolution: false,
						requiresApproval: true,
						approverStrategy: 'REQUESTER_MANAGER',
						visibilityScope: 'ALL_USERS',
						requiresDevice: false,
						requiresLocation: true,
						defaultChecklist: ['Validar aprobación de jefatura', 'Verificar stock', 'Coordinar entrega']
					}
				]
			}
		]
	},
	{
		code: 'HD',
		name: 'Mesa de Ayuda',
		description: 'Triage general para casos que no encajan en una categoría específica.',
		icon: 'help-circle',
		sortOrder: 99,
		categories: [
			{
				name: 'Otros',
				description: 'Requerimientos generales sujetos a clasificación por Helpdesk Nivel 1.',
				sortOrder: 1,
				templates: [
					{
						name: 'Otro / No estoy seguro',
						description:
							'Usa esta opción si no encuentras una categoría exacta; Helpdesk Nivel 1 te dirigirá.',
						type: 'REQUEST',
						defaultPriority: 'MEDIUM',
						firstResponseMinutes: 120,
						resolutionMinutes: 1080,
						routingMode: 'FIXED_UNIT',
						allowFirstContactResolution: true,
						requiresApproval: false,
						approverStrategy: null,
						visibilityScope: 'ALL_USERS',
						requiresDevice: false,
						requiresLocation: true,
						defaultChecklist: [
							'Clasificar y redirigir al área correspondiente o resolver en primer contacto'
						]
					}
				]
			}
		]
	}
]

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const now = new Date()

			const existingAreas = await queryInterface.sequelize.query('SELECT id, code FROM ticket_areas', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const areaIdByCode = new Map(existingAreas.map(a => [a.code, a.id]))

			for (const areaDef of DEFAULT_CATALOG) {
				let areaId = areaIdByCode.get(areaDef.code)
				if (!areaId) {
					areaId = crypto.randomUUID()
					await queryInterface.bulkInsert(
						'ticket_areas',
						[
							{
								id: areaId,
								name: areaDef.name,
								code: areaDef.code,
								description: areaDef.description,
								icon: areaDef.icon,
								is_active: true,
								sort_order: areaDef.sortOrder,
								version: 0,
								created_at: now,
								updated_at: now
							}
						],
						{ transaction }
					)
					areaIdByCode.set(areaDef.code, areaId)
				}

				const existingCats = await queryInterface.sequelize.query(
					'SELECT id, name FROM ticket_categories WHERE area_id = :areaId',
					{
						replacements: { areaId },
						type: Sequelize.QueryTypes.SELECT,
						transaction
					}
				)
				const catIdByName = new Map(existingCats.map(c => [c.name, c.id]))

				for (const catDef of areaDef.categories) {
					let categoryId = catIdByName.get(catDef.name)
					if (!categoryId) {
						categoryId = crypto.randomUUID()
						await queryInterface.bulkInsert(
							'ticket_categories',
							[
								{
									id: categoryId,
									area_id: areaId,
									name: catDef.name,
									description: catDef.description,
									is_active: true,
									sort_order: catDef.sortOrder,
									version: 0,
									created_at: now,
									updated_at: now
								}
							],
							{ transaction }
						)
						catIdByName.set(catDef.name, categoryId)
					}

					const existingTpls = await queryInterface.sequelize.query(
						'SELECT name FROM ticket_templates WHERE category_id = :categoryId',
						{
							replacements: { categoryId },
							type: Sequelize.QueryTypes.SELECT,
							transaction
						}
					)
					const existingTplNames = new Set(existingTpls.map(t => t.name))

					const missingTpls = catDef.templates
						.filter(tpl => !existingTplNames.has(tpl.name))
						.map((tpl, idx) => ({
							id: crypto.randomUUID(),
							category_id: categoryId,
							name: tpl.name,
							description: tpl.description,
							type: tpl.type,
							default_priority: tpl.defaultPriority,
							first_response_minutes: tpl.firstResponseMinutes,
							resolution_minutes: tpl.resolutionMinutes,
							routing_mode: tpl.routingMode,
							default_unidad_id: null,
							allow_first_contact_resolution: tpl.allowFirstContactResolution,
							requires_approval: tpl.requiresApproval,
							approver_strategy: tpl.approverStrategy,
							approver_unidad_id: null,
							approver_user_id: null,
							visibility_scope: tpl.visibilityScope,
							allowed_creator_unidad_ids: JSON.stringify([]),
							requires_device: tpl.requiresDevice,
							requires_location: tpl.requiresLocation,
							form_schema: JSON.stringify([]),
							default_checklist: JSON.stringify(tpl.defaultChecklist ?? []),
							suggested_manual_ids: JSON.stringify([]),
							suggested_known_error_ids: JSON.stringify([]),
							is_active: true,
							sort_order: idx + 1,
							version: 0,
							created_at: now,
							updated_at: now
						}))

					if (missingTpls.length > 0) {
						await queryInterface.bulkInsert('ticket_templates', missingTpls, { transaction })
					}
				}
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	},

	async down(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const codes = DEFAULT_CATALOG.map(a => a.code)
			const areas = await queryInterface.sequelize.query('SELECT id FROM ticket_areas WHERE code IN (:codes)', {
				replacements: { codes },
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const areaIds = areas.map(a => a.id)
			if (areaIds.length > 0) {
				const cats = await queryInterface.sequelize.query(
					'SELECT id FROM ticket_categories WHERE area_id IN (:areaIds)',
					{
						replacements: { areaIds },
						type: Sequelize.QueryTypes.SELECT,
						transaction
					}
				)
				const catIds = cats.map(c => c.id)
				if (catIds.length > 0) {
					await queryInterface.bulkDelete(
						'ticket_templates',
						{ category_id: { [Sequelize.Op.in]: catIds } },
						{ transaction }
					)
				}
				await queryInterface.bulkDelete(
					'ticket_categories',
					{ area_id: { [Sequelize.Op.in]: areaIds } },
					{ transaction }
				)
				await queryInterface.bulkDelete('ticket_areas', { id: { [Sequelize.Op.in]: areaIds } }, { transaction })
			}
			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

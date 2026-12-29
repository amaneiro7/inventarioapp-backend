'use strict'

const crypto = require('node:crypto')

function normalizeText(value) {
	return String(value ?? '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/\s+/g, ' ')
		.trim()
}

const RULES_CONFIG = [
	{
		areaCode: 'TI',
		administrativeRegionFallbackId: '1',
		administrativeRegionName: 'Soporte Técnico Región Capital',
		targetUnidadName: 'Gerencia De Soporte Técnico Caracas',
		priority: 10
	},
	{
		areaCode: 'TI',
		administrativeRegionFallbackId: '2',
		administrativeRegionName: 'Soporte Técnico Región Occidente',
		targetUnidadName: 'Gerencia De Soporte Técnico Occidente',
		priority: 10
	}
]

/** @type {import('sequelize-cli').Migration} */
module.exports = {
	async up(queryInterface, Sequelize) {
		const transaction = await queryInterface.sequelize.transaction()
		try {
			const now = new Date()

			const areas = await queryInterface.sequelize.query('SELECT id, code FROM ticket_areas', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const areaByCode = new Map(areas.map(a => [a.code, a.id]))

			const adminRegions = await queryInterface.sequelize.query('SELECT id, name FROM administrative_regions', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const adminRegionById = new Map(adminRegions.map(r => [String(r.id), String(r.id)]))
			const adminRegionByNormName = new Map(adminRegions.map(r => [normalizeText(r.name), String(r.id)]))

			const unidades = await queryInterface.sequelize.query(
				'SELECT id, name FROM unidades WHERE deleted_at IS NULL',
				{
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const unidadByNormName = new Map(unidades.map(u => [normalizeText(u.name), u.id]))

			const existingRules = await queryInterface.sequelize.query(
				`SELECT area_id, category_id, template_id, region_id, administrative_region_id, target_unidad_id
				 FROM ticket_routing_rules`,
				{
					type: Sequelize.QueryTypes.SELECT,
					transaction
				}
			)
			const existingKeys = new Set(
				existingRules
					.filter(r => !r.category_id && !r.template_id && !r.region_id)
					.map(r => `${r.area_id}::${r.administrative_region_id}::${r.target_unidad_id}`)
			)

			const toInsert = []
			for (const cfg of RULES_CONFIG) {
				const areaId = areaByCode.get(cfg.areaCode)
				const adminRegionId =
					adminRegionByNormName.get(normalizeText(cfg.administrativeRegionName)) ??
					adminRegionById.get(cfg.administrativeRegionFallbackId)
				const targetUnidadId = unidadByNormName.get(normalizeText(cfg.targetUnidadName))

				if (!areaId || !adminRegionId || !targetUnidadId) {
					console.warn(
						`[seed_ti_regional_routing_rules] Omitida regla para ${cfg.administrativeRegionName}: ` +
							`areaId=${areaId ?? 'MISSING'}, adminRegionId=${adminRegionId ?? 'MISSING'}, ` +
							`targetUnidadId=${targetUnidadId ?? 'MISSING'}`
					)
					continue
				}

				const key = `${areaId}::${adminRegionId}::${targetUnidadId}`
				if (existingKeys.has(key)) continue
				existingKeys.add(key)

				toInsert.push({
					id: crypto.randomUUID(),
					area_id: areaId,
					category_id: null,
					template_id: null,
					region_id: null,
					administrative_region_id: adminRegionId,
					target_unidad_id: targetUnidadId,
					priority: cfg.priority,
					is_active: true,
					created_at: now,
					updated_at: now
				})
			}

			if (toInsert.length > 0) {
				await queryInterface.bulkInsert('ticket_routing_rules', toInsert, { transaction })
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
			const areas = await queryInterface.sequelize.query("SELECT id FROM ticket_areas WHERE code = 'TI'", {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const areaId = areas[0]?.id
			if (!areaId) {
				await transaction.commit()
				return
			}

			const adminRegions = await queryInterface.sequelize.query('SELECT id, name FROM administrative_regions', {
				type: Sequelize.QueryTypes.SELECT,
				transaction
			})
			const adminRegionIds = RULES_CONFIG.map(cfg => {
				const found = adminRegions.find(
					r =>
						normalizeText(r.name) === normalizeText(cfg.administrativeRegionName) ||
						String(r.id) === cfg.administrativeRegionFallbackId
				)
				return found ? String(found.id) : null
			}).filter(Boolean)

			if (adminRegionIds.length > 0) {
				await queryInterface.bulkDelete(
					'ticket_routing_rules',
					{
						area_id: areaId,
						category_id: null,
						template_id: null,
						region_id: null,
						administrative_region_id: { [Sequelize.Op.in]: adminRegionIds }
					},
					{ transaction }
				)
			}

			await transaction.commit()
		} catch (error) {
			await transaction.rollback()
			throw error
		}
	}
}

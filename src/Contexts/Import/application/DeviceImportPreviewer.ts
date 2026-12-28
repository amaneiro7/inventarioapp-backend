import { randomUUID } from 'node:crypto'
import { StatusOptions } from '../../Device/Status/domain/StatusOptions'
import { TypeOfSiteList } from '../../Location/TypeOfSite/domain/TypeOfSiteList'
import { ImportAliasEntityType } from '../domain/ImportAliasEntityType'
import {
	buildExpectedOsName,
	hasSameInstalledRamModules,
	inferDefaultHardDriveTypeId,
	isGenericPlaceholder,
	isLikelySsdCapacity,
	isSolidStateHardDriveTypeName,
	matchBrand,
	matchHardDriveCapacity,
	matchLocation,
	matchModel,
	matchOperatingSystem,
	matchOperatingSystemArq,
	matchProcessor,
	mapDeviceTypeToCategoryId,
	normalizeAliasKey,
	padRamModulesToSlots,
	parseRamModules,
	stripDomainPrefix,
	type AliasLookupMap
} from '../domain/ImportNormalizer'
import type { DeviceComputerParams } from '../../Device/Device/domain/dto/Computer.dto'
import type { ImportAliasRepository } from '../domain/ImportAliasRepository'
import type { UpsertImportAliasInput } from '../domain/ImportAlias.dto'
import type { DeviceImportCatalogLoader } from '../domain/DeviceImportCatalogLoader'
import type {
	CatalogSuggestion,
	DeviceImportAction,
	DeviceImportPreviewItem,
	DeviceImportPreviewResult,
	ExistingDeviceCatalogItem,
	FieldDiff,
	ImportCatalogSnapshot,
	UnresolvedDependency
} from '../domain/DeviceImportTypes'
import type { ExcelDeviceImportParser } from '../infrastructure/ExcelDeviceImportParser'

const IPV4_REGEX = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/

const INACTIVE_OR_UNASSIGNED_STATUSES = new Set<string>([
	StatusOptions.INALMACEN,
	StatusOptions.PORDESINCORPORAR,
	StatusOptions.DESINCORPORADO,
	StatusOptions.DISPONIBLE
])

interface UnresolvedAccumulator {
	entityType: ImportAliasEntityType
	sourceValue: string
	normalizedSource: string
	affectedRowsCount: number
	sampleRowNumbers: number[]
	reason: string
	suggestions: CatalogSuggestion[]
}

function buildAliasMap(
	persisted: Array<{ entityType: ImportAliasEntityType; normalizedSource: string; targetId: string }>,
	inlineAliases: UpsertImportAliasInput[]
): AliasLookupMap {
	const map: AliasLookupMap = new Map()
	const setAlias = (entityType: ImportAliasEntityType, normalizedSource: string, targetId: string) => {
		let inner = map.get(entityType)
		if (!inner) {
			inner = new Map()
			map.set(entityType, inner)
		}
		inner.set(normalizedSource, targetId)
	}

	for (const alias of persisted) {
		setAlias(alias.entityType, alias.normalizedSource, alias.targetId)
	}
	for (const alias of inlineAliases) {
		const entityType = String(alias.entityType ?? '')
			.trim()
			.toUpperCase() as ImportAliasEntityType
		const normalizedSource = normalizeAliasKey(String(alias.sourceValue ?? ''))
		const targetId = String(alias.targetId ?? '').trim()
		if (entityType && normalizedSource && targetId) {
			setAlias(entityType, normalizedSource, targetId)
		}
	}

	return map
}

function trackUnresolved(
	registry: Map<string, UnresolvedAccumulator>,
	params: {
		entityType: ImportAliasEntityType
		sourceValue: string
		rowNumber: number
		reason: string
		suggestions: CatalogSuggestion[]
	}
): void {
	const normalizedSource = normalizeAliasKey(params.sourceValue)
	const key = `${params.entityType}:${normalizedSource}`
	const existing = registry.get(key)
	if (existing) {
		existing.affectedRowsCount += 1
		if (existing.sampleRowNumbers.length < 10 && !existing.sampleRowNumbers.includes(params.rowNumber)) {
			existing.sampleRowNumbers.push(params.rowNumber)
		}
		return
	}
	registry.set(key, {
		entityType: params.entityType,
		sourceValue: params.sourceValue,
		normalizedSource,
		affectedRowsCount: 1,
		sampleRowNumbers: [params.rowNumber],
		reason: params.reason,
		suggestions: params.suggestions
	})
}

function labelMaps(snapshot: ImportCatalogSnapshot) {
	return {
		location: new Map(snapshot.locations.map(l => [l.id, l])),
		brand: new Map(snapshot.brands.map(b => [b.id, b.name])),
		model: new Map(snapshot.models.map(m => [m.id, m])),
		processor: new Map(snapshot.processors.map(p => [p.id, p.name])),
		os: new Map(snapshot.operatingSystems.map(o => [o.id, o.name])),
		osArq: new Map(snapshot.operatingSystemArqs.map(a => [a.id, a.name])),
		hddCap: new Map(snapshot.hardDriveCapacities.map(c => [c.id, c.name])),
		hddType: new Map(snapshot.hardDriveTypes.map(t => [t.id, t.name])),
		employeeById: new Map(snapshot.employees.map(e => [e.id, e])),
		employeeByUserName: new Map(snapshot.employees.map(e => [e.userName.trim().toLowerCase(), e]))
	}
}

export class DeviceImportPreviewer {
	private readonly catalogLoader: DeviceImportCatalogLoader
	private readonly importAliasRepository: ImportAliasRepository
	private readonly parser: ExcelDeviceImportParser

	constructor({
		catalogLoader,
		importAliasRepository,
		parser
	}: {
		catalogLoader: DeviceImportCatalogLoader
		importAliasRepository: ImportAliasRepository
		parser: ExcelDeviceImportParser
	}) {
		this.catalogLoader = catalogLoader
		this.importAliasRepository = importAliasRepository
		this.parser = parser
	}

	async run({
		fileBuffer,
		inlineAliases = [],
		defaultHardDriveTypeId = null
	}: {
		fileBuffer: Buffer
		inlineAliases?: UpsertImportAliasInput[]
		defaultHardDriveTypeId?: string | null
	}): Promise<DeviceImportPreviewResult> {
		const workbook = await this.parser.parse(fileBuffer)
		const [snapshot, persistedAliases] = await Promise.all([
			this.catalogLoader.loadSnapshot(),
			this.importAliasRepository.findAll()
		])

		const aliasMap = buildAliasMap(persistedAliases, inlineAliases)
		const maps = labelMaps(snapshot)
		const unresolvedRegistry = new Map<string, UnresolvedAccumulator>()
		const items: DeviceImportPreviewItem[] = []

		const seenSerials = new Map<string, number>()
		const seenComputerNames = new Map<string, number>()

		let toCreate = 0
		let toUpdate = 0
		let unchanged = 0
		let needsReview = 0

		for (const row of workbook.rows) {
			const reasons: string[] = []
			const warnings: string[] = []
			const serialClean = !isGenericPlaceholder(row.serial) && row.serial ? row.serial.trim().toUpperCase() : null
			const computerNameClean = row.nombreEquipo ? row.nombreEquipo.trim().toUpperCase() : null
			const ipClean = row.ipAddress ? row.ipAddress.trim() : null

			// Detectar duplicados dentro del mismo Excel
			if (serialClean) {
				if (seenSerials.has(serialClean)) {
					reasons.push(
						`Serial duplicado en el Excel (también aparece en la fila ${seenSerials.get(serialClean)}).`
					)
				} else {
					seenSerials.set(serialClean, row.rowNumber)
				}
			}
			if (computerNameClean) {
				if (seenComputerNames.has(computerNameClean)) {
					reasons.push(
						`Nombre_Equipo duplicado en el Excel (también aparece en la fila ${seenComputerNames.get(computerNameClean)}).`
					)
				} else {
					seenComputerNames.set(computerNameClean, row.rowNumber)
				}
			}

			// Identificación de equipo existente: serial (no genérico) -> fallback computerName
			let existing: ExistingDeviceCatalogItem | null = null
			let matchedBy: 'serial' | 'computerName' | null = null
			if (serialClean && snapshot.devicesBySerial.has(serialClean)) {
				existing = snapshot.devicesBySerial.get(serialClean) ?? null
				matchedBy = 'serial'
			} else if (computerNameClean && snapshot.devicesByComputerName.has(computerNameClean)) {
				existing = snapshot.devicesByComputerName.get(computerNameClean) ?? null
				matchedBy = 'computerName'
			}

			if (!serialClean && !existing) {
				reasons.push(
					`Serial genérico o vacío ("${row.serial ?? ''}") y el equipo no se encontró por Nombre_Equipo.`
				)
			}

			// Resolución de catálogos (ubicación incluye fallback por IP vs locations.subnet)
			const locationMatch = matchLocation(row.ubicacion, snapshot.locations, aliasMap, ipClean)
			if (row.ubicacion && !locationMatch.id) {
				reasons.push(`Ubicación sin coincidencia: "${row.ubicacion}".`)
				trackUnresolved(unresolvedRegistry, {
					entityType: ImportAliasEntityType.LOCATION,
					sourceValue: row.ubicacion,
					rowNumber: row.rowNumber,
					reason: 'Ubicación no encontrada o ambigua en el catálogo.',
					suggestions: locationMatch.suggestions
				})
			}

			const categoryId = mapDeviceTypeToCategoryId(row.tipo)
			if (!existing && !categoryId) {
				reasons.push(`Tipo de equipo no reconocido o vacío: "${row.tipo ?? ''}".`)
			}

			const brandMatch = matchBrand(row.fabricante, snapshot.brands, aliasMap)
			if (!existing && !brandMatch.id) {
				reasons.push(
					isGenericPlaceholder(row.fabricante)
						? `Fabricante genérico o vacío: "${row.fabricante ?? ''}".`
						: `Fabricante sin coincidencia: "${row.fabricante}".`
				)
				if (row.fabricante && !isGenericPlaceholder(row.fabricante)) {
					trackUnresolved(unresolvedRegistry, {
						entityType: ImportAliasEntityType.BRAND,
						sourceValue: row.fabricante,
						rowNumber: row.rowNumber,
						reason: 'Marca no encontrada en el catálogo.',
						suggestions: brandMatch.suggestions
					})
				}
			}

			const modelMatch = matchModel(row.modelo, brandMatch.id, categoryId, snapshot.models, aliasMap)
			if (!existing && !modelMatch.id) {
				reasons.push(
					isGenericPlaceholder(row.modelo)
						? `Modelo genérico o vacío: "${row.modelo ?? ''}".`
						: `Modelo sin coincidencia: "${row.modelo}".`
				)
				if (row.modelo && !isGenericPlaceholder(row.modelo)) {
					trackUnresolved(unresolvedRegistry, {
						entityType: ImportAliasEntityType.MODEL,
						sourceValue: row.modelo,
						rowNumber: row.rowNumber,
						reason: 'Modelo no encontrado para la marca/categoría indicada.',
						suggestions: modelMatch.suggestions
					})
				}
			}

			const processorMatch = matchProcessor(row.procesador, snapshot.processors, aliasMap)
			if (row.procesador && !processorMatch.id) {
				reasons.push(`Procesador sin coincidencia: "${row.procesador}".`)
				trackUnresolved(unresolvedRegistry, {
					entityType: ImportAliasEntityType.PROCESSOR,
					sourceValue: row.procesador,
					rowNumber: row.rowNumber,
					reason: 'Procesador no encontrado en el catálogo.',
					suggestions: processorMatch.suggestions
				})
			}

			const osMatch = matchOperatingSystem(
				row.sistemaOperativo,
				row.versionSo,
				snapshot.operatingSystems,
				aliasMap
			)
			if (row.sistemaOperativo && !osMatch.id) {
				const expectedOs = buildExpectedOsName(row.sistemaOperativo, row.versionSo) ?? row.sistemaOperativo
				reasons.push(`Sistema operativo sin coincidencia: "${expectedOs}".`)
				trackUnresolved(unresolvedRegistry, {
					entityType: ImportAliasEntityType.OPERATING_SYSTEM,
					sourceValue: expectedOs,
					rowNumber: row.rowNumber,
					reason: 'Sistema operativo no encontrado en el catálogo.',
					suggestions: osMatch.suggestions
				})
			}

			const osArqMatch = matchOperatingSystemArq(row.arquitectura, snapshot.operatingSystemArqs, aliasMap)
			if (row.arquitectura && !osArqMatch.id) {
				reasons.push(`Arquitectura de SO sin coincidencia: "${row.arquitectura}".`)
				trackUnresolved(unresolvedRegistry, {
					entityType: ImportAliasEntityType.OPERATING_SYSTEM_ARQ,
					sourceValue: row.arquitectura,
					rowNumber: row.rowNumber,
					reason: 'Arquitectura no encontrada en el catálogo.',
					suggestions: osArqMatch.suggestions
				})
			}

			const hddCapMatch = matchHardDriveCapacity(row.hddPrincipal, snapshot.hardDriveCapacities, aliasMap)
			if (row.hddPrincipal !== null && !hddCapMatch.id) {
				reasons.push(`Capacidad de disco sin coincidencia o inválida: "${row.hddPrincipal} GB".`)
				trackUnresolved(unresolvedRegistry, {
					entityType: ImportAliasEntityType.HARD_DRIVE_CAPACITY,
					sourceValue: String(row.hddPrincipal),
					rowNumber: row.rowNumber,
					reason: 'Capacidad de disco principal inválida o no encontrada en el catálogo.',
					suggestions: hddCapMatch.suggestions
				})
			}

			const ramResult = parseRamModules(row.ramModulos, row.ram)
			if ((row.ramModulos || row.ram !== null) && !ramResult.valid) {
				reasons.push(ramResult.reason ?? 'RAM inválida.')
			}

			if (ipClean && !IPV4_REGEX.test(ipClean)) {
				reasons.push(`Dirección IP inválida: "${ipClean}".`)
			}

			// Empleado: si viene vacío, conservar actual en UPDATE (y null en CREATE)
			const rawUsername = stripDomainPrefix(row.usuario)
			let resolvedEmployeeId: string | null = null
			if (rawUsername) {
				const aliasEmpId = aliasMap.get(ImportAliasEntityType.EMPLOYEE)?.get(normalizeAliasKey(rawUsername))
				const emp =
					(aliasEmpId ? maps.employeeById.get(aliasEmpId) : undefined) ??
					maps.employeeByUserName.get(rawUsername)
				if (emp) {
					resolvedEmployeeId = emp.id
				} else {
					warnings.push(`Usuario "${rawUsername}" no existe en empleados; no se actualizará la asignación.`)
					trackUnresolved(unresolvedRegistry, {
						entityType: ImportAliasEntityType.EMPLOYEE,
						sourceValue: rawUsername,
						rowNumber: row.rowNumber,
						reason: 'Empleado no encontrado por userName (se conserva el asignado actual en UPDATE).',
						suggestions: []
					})
				}
			}

			let action: DeviceImportAction = 'NEEDS_REVIEW'
			let diffs: FieldDiff[] = []
			let createPayload: DeviceComputerParams | null = null
			let updatePayload: (Partial<DeviceComputerParams> & { version?: number }) | null = null

			if (existing) {
				// Rama UPDATE
				if (INACTIVE_OR_UNASSIGNED_STATUSES.has(existing.statusId)) {
					reasons.push(
						`El equipo existe en BD con estatus no asignado/almacén (statusId=${existing.statusId}) pero apareció activo en el reporte.`
					)
				}
				if (existing.locationId && locationMatch.id) {
					const loc = maps.location.get(locationMatch.id)
					if (loc?.typeOfSiteId === TypeOfSiteList.ALMACEN) {
						reasons.push('La ubicación resuelta es un almacén y el equipo está en uso.')
					}
				}

				// Advertencias sobre campos inmutables (nunca se sobrescriben en UPDATE)
				if (serialClean && existing.serial && serialClean !== existing.serial.toUpperCase()) {
					warnings.push(
						`Campo inmutable "serial" difiere (BD: "${existing.serial}", Excel: "${serialClean}"). No se modificará.`
					)
				}
				if (brandMatch.id && brandMatch.id !== existing.brandId) {
					warnings.push(
						`Campo inmutable "brandId" difiere (BD: "${maps.brand.get(existing.brandId) ?? existing.brandId}", Excel: "${brandMatch.label}"). No se modificará.`
					)
				}
				if (modelMatch.id && modelMatch.id !== existing.modelId) {
					warnings.push(
						`Campo inmutable "modelId" difiere (BD: "${maps.model.get(existing.modelId)?.name ?? existing.modelId}", Excel: "${modelMatch.label}"). No se modificará.`
					)
				}

				const payload: Partial<DeviceComputerParams> & { version?: number } = {
					version: existing.version
				}

				if (locationMatch.id && locationMatch.id !== existing.locationId) {
					payload.locationId = locationMatch.id
					diffs.push({
						field: 'locationId',
						oldValue: existing.locationId,
						newValue: locationMatch.id,
						oldLabel: existing.locationId ? (maps.location.get(existing.locationId)?.name ?? null) : null,
						newLabel: locationMatch.label
					})
				}

				// Conservar employeeId actual si Usuario está vacío o no resolvió
				if (resolvedEmployeeId && resolvedEmployeeId !== existing.employeeId) {
					payload.employeeId = resolvedEmployeeId
					const oldEmp = existing.employeeId ? maps.employeeById.get(existing.employeeId) : null
					const newEmp = maps.employeeById.get(resolvedEmployeeId)
					diffs.push({
						field: 'employeeId',
						oldValue: existing.employeeId,
						newValue: resolvedEmployeeId,
						oldLabel: oldEmp ? `${oldEmp.userName} (${oldEmp.name} ${oldEmp.lastName})`.trim() : null,
						newLabel: newEmp ? `${newEmp.userName} (${newEmp.name} ${newEmp.lastName})`.trim() : null
					})
				}

				if (existing.computer) {
					if (computerNameClean && computerNameClean !== existing.computer.computerName?.toUpperCase()) {
						payload.computerName = row.nombreEquipo!.trim()
						diffs.push({
							field: 'computerName',
							oldValue: existing.computer.computerName,
							newValue: payload.computerName
						})
					}
					if (ipClean && IPV4_REGEX.test(ipClean) && ipClean !== existing.computer.ipAddress) {
						payload.ipAddress = ipClean
						diffs.push({
							field: 'ipAddress',
							oldValue: existing.computer.ipAddress,
							newValue: ipClean
						})
					}
					if (processorMatch.id && processorMatch.id !== existing.computer.processorId) {
						payload.processorId = processorMatch.id
						diffs.push({
							field: 'processorId',
							oldValue: existing.computer.processorId,
							newValue: processorMatch.id,
							oldLabel: existing.computer.processorId
								? (maps.processor.get(existing.computer.processorId) ?? null)
								: null,
							newLabel: processorMatch.label
						})
					}
					if (
						ramResult.valid &&
						!hasSameInstalledRamModules(existing.computer.memoryRam, ramResult.modules)
					) {
						const existingModel = maps.model.get(existing.modelId)
						const targetSlotCount =
							existingModel?.memoryRamSlotQuantity ??
							(existing.computer.memoryRam.length > 0 ? existing.computer.memoryRam.length : null)
						const paddedRam = padRamModulesToSlots(ramResult.modules, targetSlotCount)
						payload.memoryRam = paddedRam
						diffs.push({
							field: 'memoryRam',
							oldValue: existing.computer.memoryRam,
							newValue: paddedRam
						})
					}
					if (hddCapMatch.id && hddCapMatch.id !== existing.computer.hardDriveCapacityId) {
						payload.hardDriveCapacityId = hddCapMatch.id
						diffs.push({
							field: 'hardDriveCapacityId',
							oldValue: existing.computer.hardDriveCapacityId,
							newValue: hddCapMatch.id,
							oldLabel: existing.computer.hardDriveCapacityId
								? (maps.hddCap.get(existing.computer.hardDriveCapacityId) ?? null)
								: null,
							newLabel: hddCapMatch.label
						})
					}
					if (hddCapMatch.id && isLikelySsdCapacity(row.hddPrincipal)) {
						const inferredSsdTypeId = inferDefaultHardDriveTypeId(
							row.hddPrincipal,
							snapshot.hardDriveTypes,
							defaultHardDriveTypeId,
							existing.categoryId
						)
						const currentTypeName = existing.computer.hardDriveTypeId
							? (maps.hddType.get(existing.computer.hardDriveTypeId) ?? null)
							: null
						if (
							inferredSsdTypeId &&
							inferredSsdTypeId !== existing.computer.hardDriveTypeId &&
							!isSolidStateHardDriveTypeName(currentTypeName)
						) {
							payload.hardDriveTypeId = inferredSsdTypeId
							diffs.push({
								field: 'hardDriveTypeId',
								oldValue: existing.computer.hardDriveTypeId,
								newValue: inferredSsdTypeId,
								oldLabel: currentTypeName,
								newLabel: maps.hddType.get(inferredSsdTypeId) ?? null
							})
						}
					} else if (
						hddCapMatch.id &&
						hddCapMatch.id !== existing.computer.hardDriveCapacityId &&
						!existing.computer.hardDriveTypeId
					) {
						const inferredTypeId = inferDefaultHardDriveTypeId(
							row.hddPrincipal,
							snapshot.hardDriveTypes,
							defaultHardDriveTypeId,
							existing.categoryId
						)
						if (inferredTypeId) {
							payload.hardDriveTypeId = inferredTypeId
							diffs.push({
								field: 'hardDriveTypeId',
								oldValue: null,
								newValue: inferredTypeId,
								oldLabel: null,
								newLabel: maps.hddType.get(inferredTypeId) ?? null
							})
						}
					}
					if (osMatch.id && osMatch.id !== existing.computer.operatingSystemId) {
						payload.operatingSystemId = osMatch.id
						diffs.push({
							field: 'operatingSystemId',
							oldValue: existing.computer.operatingSystemId,
							newValue: osMatch.id,
							oldLabel: existing.computer.operatingSystemId
								? (maps.os.get(existing.computer.operatingSystemId) ?? null)
								: null,
							newLabel: osMatch.label
						})
					}
					if (osArqMatch.id && osArqMatch.id !== existing.computer.operatingSystemArqId) {
						payload.operatingSystemArqId = osArqMatch.id
						diffs.push({
							field: 'operatingSystemArqId',
							oldValue: existing.computer.operatingSystemArqId,
							newValue: osArqMatch.id,
							oldLabel: existing.computer.operatingSystemArqId
								? (maps.osArq.get(existing.computer.operatingSystemArqId) ?? null)
								: null,
							newLabel: osArqMatch.label
						})
					}
				}

				if (reasons.length > 0) {
					action = 'NEEDS_REVIEW'
					needsReview += 1
				} else if (diffs.length === 0) {
					action = 'UNCHANGED'
					unchanged += 1
				} else {
					action = 'UPDATE'
					updatePayload = payload
					toUpdate += 1
				}
			} else {
				// Rama CREATE (siempre crear nuevos si todo está resuelto)
				if (!locationMatch.id && !row.ubicacion) {
					reasons.push('Falta la ubicación requerida para crear el equipo.')
				} else if (locationMatch.id) {
					const loc = maps.location.get(locationMatch.id)
					if (loc?.typeOfSiteId === TypeOfSiteList.ALMACEN) {
						reasons.push('La ubicación resuelta es un almacén; no se puede crear en estatus "En Uso".')
					}
				}
				if (modelMatch.id && brandMatch.id && categoryId) {
					const modelObj = maps.model.get(modelMatch.id)
					if (modelObj && (modelObj.brandId !== brandMatch.id || modelObj.categoryId !== categoryId)) {
						reasons.push('El modelo resuelto no pertenece a la marca y categoría indicadas.')
					}
				}
				if (!computerNameClean) reasons.push('Falta Nombre_Equipo requerido para crear el equipo.')
				if (!ipClean) reasons.push('Falta IPAddress requerida para crear el equipo en estatus "En Uso".')
				if (!processorMatch.id && !row.procesador)
					reasons.push('Falta Procesador requerido para crear el equipo.')
				if (!ramResult.valid && !row.ramModulos && row.ram === null) {
					reasons.push('Falta memoria RAM requerida para crear el equipo.')
				}
				if (!hddCapMatch.id && row.hddPrincipal === null) {
					reasons.push('Falta HDD_principal requerido para crear el equipo.')
				}
				const hddTypeId = inferDefaultHardDriveTypeId(
					row.hddPrincipal,
					snapshot.hardDriveTypes,
					defaultHardDriveTypeId,
					categoryId
				)
				if (!hddTypeId) {
					reasons.push('No existe un tipo de disco duro disponible para asignar al nuevo equipo.')
				}
				if (!osMatch.id && !row.sistemaOperativo) {
					reasons.push('Falta Sistema_Operativo requerido para crear el equipo.')
				}
				if (!osArqMatch.id && !row.arquitectura) {
					reasons.push('Falta Arquitectura de SO requerida para crear el equipo.')
				}

				if (
					reasons.length === 0 &&
					serialClean &&
					categoryId &&
					brandMatch.id &&
					modelMatch.id &&
					locationMatch.id &&
					computerNameClean &&
					ipClean &&
					processorMatch.id &&
					ramResult.valid &&
					hddCapMatch.id &&
					hddTypeId &&
					osMatch.id &&
					osArqMatch.id
				) {
					action = 'CREATE'
					createPayload = {
						id: randomUUID(),
						serial: serialClean,
						activo: null,
						statusId: StatusOptions.INUSE,
						categoryId,
						brandId: brandMatch.id,
						modelId: modelMatch.id,
						employeeId: resolvedEmployeeId,
						locationId: locationMatch.id,
						observation: 'Creado vía importación masiva',
						stockNumber: null,
						parentDeviceId: null,
						computerName: row.nombreEquipo!.trim(),
						processorId: processorMatch.id,
						memoryRam: padRamModulesToSlots(
							ramResult.modules,
							maps.model.get(modelMatch.id)?.memoryRamSlotQuantity
						),
						hardDriveCapacityId: hddCapMatch.id,
						hardDriveTypeId: hddTypeId,
						operatingSystemId: osMatch.id,
						operatingSystemArqId: osArqMatch.id,
						macAddress: null,
						ipAddress: ipClean
					}
					toCreate += 1
				} else {
					action = 'NEEDS_REVIEW'
					needsReview += 1
				}
			}

			items.push({
				rowNumber: row.rowNumber,
				action,
				matchedBy,
				existingDeviceId: existing?.id ?? null,
				existingVersion: existing?.version ?? null,
				serial: serialClean ?? row.serial,
				computerName: row.nombreEquipo,
				ipAddress: ipClean,
				ubicacion: row.ubicacion,
				usuario: row.usuario,
				diffs,
				reasons,
				warnings,
				createPayload,
				updatePayload
			})
		}

		const unresolvedDependencies: UnresolvedDependency[] = Array.from(unresolvedRegistry.values()).sort(
			(a, b) => b.affectedRowsCount - a.affectedRowsCount
		)

		return {
			sheetName: workbook.sheetName,
			summary: {
				totalRows: workbook.rows.length,
				toCreate,
				toUpdate,
				unchanged,
				needsReview,
				unresolvedDependenciesCount: unresolvedDependencies.length,
				errorsSheetRows: workbook.errorsSheet?.totalRows ?? 0
			},
			errorsSheet: workbook.errorsSheet,
			unresolvedDependencies,
			items
		}
	}
}

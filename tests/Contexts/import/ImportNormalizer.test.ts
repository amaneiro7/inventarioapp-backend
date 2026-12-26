import { CategoryValues } from '../../../src/Contexts/Category/Category/domain/CategoryOptions'
import { ImportAliasEntityType } from '../../../src/Contexts/Import/domain/ImportAliasEntityType'
import {
	buildExpectedOsName,
	hasSameInstalledRamModules,
	inferDefaultHardDriveTypeId,
	ipMatchesLocationSubnet,
	isGenericPlaceholder,
	matchBrand,
	matchHardDriveCapacity,
	matchLocation,
	matchModel,
	matchOperatingSystem,
	matchOperatingSystemArq,
	matchProcessor,
	matchesWithQuestionWildcard,
	padRamModulesToSlots,
	parseRamModules,
	stripDomainPrefix,
	type AliasLookupMap
} from '../../../src/Contexts/Import/domain/ImportNormalizer'

describe('ImportNormalizer', () => {
	const emptyAliases: AliasLookupMap = new Map()

	it('matches locations with lost accents (?) and disambiguates duplicate agency codes', () => {
		const locations = [
			{ id: 'loc-106', name: 'Agencia (106) Carúpano CC Cristal', typeOfSiteId: '2' },
			{ id: 'loc-011-a', name: 'Agencia (011) La Candelaria Casabera', typeOfSiteId: '2' },
			{ id: 'loc-011-b', name: 'Agencia (011) Taquilla Hosp. Ortopédico Infantil', typeOfSiteId: '2' },
			{ id: 'loc-piso2', name: 'Sede Administrativa - Piso 2', typeOfSiteId: '1' }
		]

		expect(
			matchesWithQuestionWildcard('Agencia (106) Car?pano CC Cristal', 'Agencia (106) Carúpano CC Cristal')
		).toBe(true)

		const carupano = matchLocation('Agencia (106) Car?pano CC Cristal', locations, emptyAliases)
		expect(carupano.id).toBe('loc-106')

		const ortopedico = matchLocation('Agencia (011) Taquilla Hosp. Ortop?dico Infantil', locations, emptyAliases)
		expect(ortopedico.id).toBe('loc-011-b')

		const unstandardized = matchLocation('Sede Admin Piso 2', locations, emptyAliases)
		expect(unstandardized.id).toBeNull()
		expect(unstandardized.suggestions.length).toBeGreaterThan(0)
		expect(unstandardized.suggestions[0].id).toBe('loc-piso2')
	})

	it('matches processors by collapsed spaces, whole numberModel token (without i5-8400/i5-8400T confusion), and collection+frequency', () => {
		const processors = [
			{
				id: 'cpu-e7500',
				name: 'Intel Core 2 Duo E7500 2.93GHz',
				productCollection: 'Core 2 Duo',
				numberModel: 'E7500',
				frequency: '2.93GHz'
			},
			{
				id: 'cpu-8400',
				name: 'Intel Core i5-8400 2.80GHz',
				productCollection: 'Core i5',
				numberModel: 'i5-8400',
				frequency: '2.80GHz'
			},
			{
				id: 'cpu-8400t',
				name: 'Intel Core i5-8400T 1.70GHz',
				productCollection: 'Core i5',
				numberModel: 'i5-8400T',
				frequency: '1.70GHz'
			},
			{
				id: 'cpu-g630',
				name: 'Intel Pentium G630 2.70GHz',
				productCollection: 'Pentium',
				numberModel: 'G630',
				frequency: '2.70GHz'
			}
		]

		expect(matchProcessor('Intel(R) Core(TM)2 Duo CPU     E7500  @ 2.93GHz', processors, emptyAliases).id).toBe(
			'cpu-e7500'
		)

		expect(matchProcessor('Intel(R) Core(TM) i5-8400T CPU @ 1.70GHz', processors, emptyAliases).id).toBe(
			'cpu-8400t'
		)

		expect(matchProcessor('Intel(R) Pentium(R) CPU  @ 2.70GHz', processors, emptyAliases).id).toBe('cpu-g630')
	})

	it('builds expected OS names matching Windows 10/11 <build> and legacy Windows 7/8/8.1', () => {
		expect(buildExpectedOsName('Microsoft Windows 10 Pro', '22H2')).toBe('Windows 10 22H2')
		expect(buildExpectedOsName('Microsoft Windows 11 Pro', '24H2')).toBe('Windows 11 24H2')
		expect(buildExpectedOsName('Microsoft Windows 7 Professional', 'NT 6.1')).toBe('Windows 7')
		expect(buildExpectedOsName('Microsoft Windows 8.1 Pro', 'NT 6.3')).toBe('Windows 8.1')
		expect(buildExpectedOsName('Microsoft Windows 8 Enterprise', 'NT 6.2')).toBe('Windows 8')

		const osCatalog = [
			{
				id: 'os-10-22h2',
				name: 'Windows 10 22H2',
				version: '22H2',
				buildNumber: '19045',
				operatingSystemFamilyId: 'win10'
			},
			{ id: 'os-7', name: 'Windows 7', version: '', buildNumber: '7601', operatingSystemFamilyId: 'win7' }
		]
		expect(matchOperatingSystem('Microsoft Windows 10 Pro', '22H2', osCatalog, emptyAliases).id).toBe('os-10-22h2')
		expect(matchOperatingSystem('Microsoft Windows 7 Professional', 'NT 6.1', osCatalog, emptyAliases).id).toBe(
			'os-7'
		)

		const arqs = [
			{ id: 'arq-64', name: '64 bits' },
			{ id: 'arq-32', name: '32 bits' }
		]
		expect(matchOperatingSystemArq('64 bits', arqs, emptyAliases).id).toBe('arq-64')
		expect(matchOperatingSystemArq('x86', arqs, emptyAliases).id).toBe('arq-32')
	})

	it('normalizes domain usernames, RAM modules, generic placeholders, brands, models and HDD capacities', () => {
		expect(stripDomainPrefix('BNC\\frivera')).toBe('frivera')
		expect(stripDomainPrefix('')).toBeNull()

		expect(parseRamModules('2_2')).toEqual({ modules: [2, 2], valid: true })
		expect(parseRamModules('0.5_1_1_1')).toEqual({ modules: [0.5, 1, 1, 1], valid: true })
		expect(parseRamModules('3').valid).toBe(false)

		expect(isGenericPlaceholder('To Be Filled By O.E.M.')).toBe(true)
		expect(isGenericPlaceholder('System Serial Number')).toBe(true)
		expect(isGenericPlaceholder('MJ08H4RV')).toBe(false)

		const brands = [
			{ id: 'brand-hp', name: 'HP' },
			{ id: 'brand-lenovo', name: 'Lenovo' }
		]
		expect(matchBrand('Hewlett-Packard', brands, emptyAliases).id).toBe('brand-hp')

		const models = [
			{ id: 'model-m720q', name: 'ThinkCentre M720q', brandId: 'brand-lenovo', categoryId: '1', generic: false },
			{ id: 'model-6000', name: 'HP Compaq 6000 Pro SFF', brandId: 'brand-hp', categoryId: '1', generic: false }
		]
		expect(matchModel('HP Compaq 6000 Pro SFF PC', 'brand-hp', '1', models, emptyAliases).id).toBe('model-6000')

		const hdds = [
			{ id: 'hdd-500', name: '500 GB' },
			{ id: 'hdd-1000', name: '1 TB' }
		]
		expect(matchHardDriveCapacity(1000, hdds, emptyAliases).id).toBe('hdd-1000')
		expect(matchHardDriveCapacity(0, hdds, emptyAliases).id).toBeNull()

		const aliases: AliasLookupMap = new Map([
			[ImportAliasEntityType.LOCATION, new Map([['sede principal piso 2', 'loc-custom']])]
		])
		expect(
			matchLocation(
				'Sede Principal Piso 2',
				[{ id: 'loc-custom', name: 'Piso 2 TI', typeOfSiteId: '1' }],
				aliases
			).id
		).toBe('loc-custom')
	})

	it('resolves locations using IPAddress vs locations.subnet as disambiguator and fallback', () => {
		expect(ipMatchesLocationSubnet('10.235.5.44', '10.235.5.0')).toEqual({ matched: true, prefixLength: 24 })
		expect(ipMatchesLocationSubnet('10.235.6.44', '10.235.5.0')).toEqual({ matched: false, prefixLength: 24 })
		expect(ipMatchesLocationSubnet('10.235.5.44', '10.235.0.0/16')).toEqual({ matched: true, prefixLength: 16 })
		expect(ipMatchesLocationSubnet('invalid-ip', '10.235.5.0')).toEqual({ matched: false, prefixLength: 0 })

		const locations = [
			{ id: 'loc-011-a', name: 'Agencia (011) La Candelaria Casabera', typeOfSiteId: '2', subnet: '10.100.11.0' },
			{
				id: 'loc-011-b',
				name: 'Agencia (011) Taquilla Hosp. Ortopédico Infantil',
				typeOfSiteId: '2',
				subnet: '10.101.11.0'
			},
			{ id: 'loc-sede-16', name: 'Sede Administrativa - Piso 0', typeOfSiteId: '1', subnet: '10.235.0.0/16' },
			{ id: 'loc-piso5', name: 'Sede Administrativa - Piso 5', typeOfSiteId: '1', subnet: '10.235.5.0/24' },
			{ id: 'loc-shared-a', name: 'Torre Piso 8 Ala Norte', typeOfSiteId: '1', subnet: '10.235.8.0' },
			{ id: 'loc-shared-b', name: 'Torre Piso 8 Ala Sur', typeOfSiteId: '1', subnet: '10.235.8.0' }
		]

		// Fallback por subnet más específica (/24 gana sobre /16) cuando el nombre no está estandarizado
		const fallbackBySubnet = matchLocation('Torre BNC Gerencia Finanzas', locations, emptyAliases, '10.235.5.44')
		expect(fallbackBySubnet.id).toBe('loc-piso5')
		expect(fallbackBySubnet.matchedBy).toBe('subnet')

		// Desambiguación de código de agencia duplicado (011) usando IP vs subnet
		const disambiguatedAgency = matchLocation('Agencia (011) Taquilla', locations, emptyAliases, '10.101.11.12')
		expect(disambiguatedAgency.id).toBe('loc-011-b')
		expect(disambiguatedAgency.matchedBy).toBe('subnet')

		// Subnet compartida devuelve esas ubicaciones como sugerencias prioritarias
		const sharedSubnet = matchLocation('Gerencia Desconocida', locations, emptyAliases, '10.235.8.20')
		expect(sharedSubnet.id).toBeNull()
		expect(sharedSubnet.suggestions.map(s => s.id)).toEqual(['loc-shared-a', 'loc-shared-b'])
		expect(sharedSubnet.suggestions[0].confidence).toBe(0.85)
	})

	it('maps SSD/eMMC commercial disk equivalents, infers SDD vs SDD M.2 for laptops, and pads RAM slots with zeros', () => {
		const capacities = [
			{ id: 'hdd-64', name: '64' },
			{ id: 'hdd-120', name: '120' },
			{ id: 'hdd-250', name: '250' },
			{ id: 'hdd-500', name: '500' },
			{ id: 'hdd-1000', name: '1000' }
		]
		expect(matchHardDriveCapacity(512, capacities, emptyAliases).id).toBe('hdd-500')
		expect(matchHardDriveCapacity(480, capacities, emptyAliases).id).toBe('hdd-500')
		expect(matchHardDriveCapacity(240, capacities, emptyAliases).id).toBe('hdd-250')
		expect(matchHardDriveCapacity(256, capacities, emptyAliases).id).toBe('hdd-250')
		expect(matchHardDriveCapacity(62, capacities, emptyAliases).id).toBe('hdd-64')

		const types = [
			{ id: '1', name: 'HDD' },
			{ id: '2', name: 'SDD' },
			{ id: '3', name: 'SDD M.2' },
			{ id: '6', name: 'eMMC' }
		]
		expect(inferDefaultHardDriveTypeId(512, types, null, CategoryValues.COMPUTADORAS)).toBe('2')
		expect(inferDefaultHardDriveTypeId(480, types, null, CategoryValues.COMPUTADORAS)).toBe('2')
		expect(inferDefaultHardDriveTypeId(512, types, null, CategoryValues.LAPTOPS)).toBe('3')
		expect(inferDefaultHardDriveTypeId(500, types, null, CategoryValues.COMPUTADORAS)).toBe('1')
		expect(inferDefaultHardDriveTypeId(62, types, null, CategoryValues.COMPUTADORAS)).toBe('6')

		expect(padRamModulesToSlots([4], 4)).toEqual([4, 0, 0, 0])
		expect(padRamModulesToSlots([2, 2], 4)).toEqual([2, 2, 0, 0])
		expect(hasSameInstalledRamModules([4, 0, 0, 0], [4])).toBe(true)
		expect(hasSameInstalledRamModules([0, 4, 0, 0], [4])).toBe(true)
		expect(hasSameInstalledRamModules([4, 0, 0, 0], [4, 4])).toBe(false)
	})
})

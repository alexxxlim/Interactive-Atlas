import type { Feature, FeatureCollection, MultiPolygon, Polygon, Position } from 'geojson'

export const atlasFiles = {
  regions: 'russia_regions.geojson',
  indicators: 'indicators_meta.json',
  observations: 'indicators_data.json',
  ageSexShares: 'age_sex_shares.json',
} as const

export type Region = {
  region_code: string
  region_name: string
}

export type RegionPair = [Region, Region]
export type RegionGeometry = Polygon | MultiPolygon
export type Regions = FeatureCollection<RegionGeometry, Region>

export type Indicator = {
  id: string
  name: string
  unit: string
  type: 'scalar' | 'pyramid'
  higherIsBetter: boolean | null
  sourceNote: string
}

type Observation = {
  region_code: string
  indicator_id: string
  year: number
  value: number | null
}

export type RegionValues = ReadonlyMap<string, number | null>

export type AtlasData = {
  regions: Regions
  regionOptions: Region[]
  indicators: Indicator[]
  values: Map<string, Map<number, RegionValues>>
  years: number[]
  indicatorYears: Map<string, number[]>
}

const regionNames = new Intl.Collator('ru')

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function isText(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value === value.trim()
}

function isPosition(value: unknown): value is Position {
  return Array.isArray(value) && value.length >= 2 && value.every(Number.isFinite) &&
    Math.abs(value[0]) <= 180 && Math.abs(value[1]) <= 90
}

function isPolygon(value: unknown): value is Position[][] {
  return Array.isArray(value) && value.length > 0 && value.every(ring => {
    if (!Array.isArray(ring) || ring.length < 4 || !ring.every(isPosition)) return false
    const first = ring[0]
    const last = ring[ring.length - 1]
    return first[0] === last[0] && first[1] === last[1]
  })
}

function isRegionFeature(value: unknown): value is Feature<RegionGeometry, Region> {
  if (!isRecord(value) || value.type !== 'Feature' || !isRecord(value.properties) ||
    !isText(value.properties.region_code) || !isText(value.properties.region_name) ||
    !isRecord(value.geometry)) return false

  const { type, coordinates } = value.geometry
  if (type === 'Polygon') return isPolygon(coordinates)
  return type === 'MultiPolygon' && Array.isArray(coordinates) && coordinates.length > 0 &&
    coordinates.every(isPolygon)
}

function isIndicator(value: unknown): value is Indicator {
  return isRecord(value) && isText(value.id) && isText(value.name) && isText(value.unit) &&
    (value.type === 'scalar' || value.type === 'pyramid') &&
    (typeof value.higherIsBetter === 'boolean' || value.higherIsBetter === null) &&
    isText(value.sourceNote)
}

function isObservation(value: unknown): value is Observation {
  return isRecord(value) && isText(value.region_code) && isText(value.indicator_id) &&
    typeof value.year === 'number' && Number.isSafeInteger(value.year) &&
    (value.value === null || (typeof value.value === 'number' && Number.isFinite(value.value)))
}

export async function loadJson(file: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`, { signal })
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`)
  return response.json()
}

export async function loadAtlasFiles(signal: AbortSignal): Promise<AtlasData | null> {
  const [geoJson, indicators, observations] = await Promise.all([
    loadJson(atlasFiles.regions, signal),
    loadJson(atlasFiles.indicators, signal),
    loadJson(atlasFiles.observations, signal),
  ])

  if (!isRecord(geoJson) || geoJson.type !== 'FeatureCollection' ||
    !Array.isArray(geoJson.features) || !geoJson.features.every(isRegionFeature)) {
    throw new Error(`${atlasFiles.regions}: неверная геометрия регионов`)
  }
  if (!Array.isArray(indicators) || !indicators.every(isIndicator)) {
    throw new Error(`${atlasFiles.indicators}: неверный справочник показателей`)
  }
  if (!Array.isArray(observations) || !observations.every(isObservation)) {
    throw new Error(`${atlasFiles.observations}: неверный формат наблюдений`)
  }

  const features = geoJson.features
  const regionOptions = features.map(feature => feature.properties)
    .sort((a, b) => regionNames.compare(a.region_name, b.region_name))
  const regionCodes = new Set(regionOptions.map(region => region.region_code))
  const indicatorIds = new Set(indicators.filter(item => item.type === 'scalar').map(item => item.id))
  if (regionCodes.size !== features.length || new Set(indicators.map(item => item.id)).size !== indicators.length) {
    throw new Error('В справочнике есть повторяющиеся коды')
  }
  if (!features.length || !indicators.length || !observations.length) return null

  const values = new Map<string, Map<number, Map<string, number | null>>>()
  const availableYears = new Set<number>()
  const yearsByIndicator = new Map<string, Set<number>>()

  for (const { region_code, indicator_id, year, value } of observations) {
    if (!regionCodes.has(region_code) || !indicatorIds.has(indicator_id)) {
      throw new Error(`Неизвестный регион или показатель: ${region_code}, ${indicator_id}`)
    }
    const series = values.get(indicator_id) ?? new Map<number, Map<string, number | null>>()
    const yearValues = series.get(year) ?? new Map<string, number | null>()
    if (yearValues.has(region_code)) throw new Error(`Повтор наблюдения: ${region_code}, ${indicator_id}, ${year}`)
    yearValues.set(region_code, value)
    series.set(year, yearValues)
    values.set(indicator_id, series)

    if (value !== null) {
      const years = yearsByIndicator.get(indicator_id) ?? new Set<number>()
      years.add(year)
      yearsByIndicator.set(indicator_id, years)
      availableYears.add(year)
    }
  }

  if (!availableYears.size) return null

  return {
    regions: { type: 'FeatureCollection', features },
    regionOptions,
    indicators: indicators.filter(item => yearsByIndicator.has(item.id)),
    values,
    years: [...availableYears].sort((a, b) => b - a),
    indicatorYears: new Map([...yearsByIndicator].map(([id, years]) => [id, [...years].sort((a, b) => b - a)])),
  }
}

import type { FeatureCollection } from 'geojson'

// Замените эти четыре файла в public/data/ на проверенную поставку с теми же именами.
export const atlasFiles = {
  regions: 'russia_regions.geojson',
  indicators: 'indicators_meta.json',
  observations: 'indicators_data.json',
  ageSex: 'age_sex_data.json',
} as const

export async function loadAtlasFiles(signal: AbortSignal) {
  const [regions, indicators, observations, ageSex] = await Promise.all([
    loadRegions(signal),
    loadRows(atlasFiles.indicators, signal),
    loadRows(atlasFiles.observations, signal),
    loadRows(atlasFiles.ageSex, signal),
  ])

  return { regions, indicators, observations, ageSex }
}

async function loadJson(file: string, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${file}`, { signal })
  if (!response.ok) throw new Error(`${file}: HTTP ${response.status}`)
  return response.json()
}

async function loadRegions(signal: AbortSignal): Promise<FeatureCollection> {
  const regions = await loadJson(atlasFiles.regions, signal)
  if (
    typeof regions !== 'object' || regions === null ||
    !('type' in regions) || regions.type !== 'FeatureCollection' ||
    !('features' in regions) || !Array.isArray(regions.features)
  ) {
    throw new Error(`${atlasFiles.regions}: ожидалась коллекция объектов GeoJSON`)
  }
  return { type: 'FeatureCollection', features: regions.features }
}

async function loadRows(file: string, signal: AbortSignal): Promise<unknown[]> {
  const rows = await loadJson(file, signal)
  if (!Array.isArray(rows)) throw new Error(`${file}: ожидался массив JSON`)
  return rows
}

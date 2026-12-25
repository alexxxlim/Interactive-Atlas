import { useEffect, useState } from 'react'
import { atlasFiles, isRecord, isText, loadJson, type Region } from './atlasFiles'

export const ageSexIndicatorId = 'age_sex'
export const ageSexIndicatorName = 'Половозрастная структура'

type Shares = (number | null)[]
type AgeSexShares = { male: Shares; female: Shares }

type AgeSexData = {
  ageGroups: string[]
  source: { name: string; indicator: string }
  observations: Map<number, Map<string, AgeSexShares>>
  years: number[]
}

export type AgeSexState =
  | { status: 'loading' | 'waiting' | 'error' }
  | { status: 'loaded'; data: AgeSexData }

function isShares(value: unknown, length: number): value is Shares {
  return Array.isArray(value) && value.length === length && value.every(share =>
    share === null || (typeof share === 'number' && Number.isFinite(share) && share >= 0 && share <= 100),
  )
}

async function loadAgeSexShares(regions: Region[], signal: AbortSignal): Promise<AgeSexData | null> {
  const file = atlasFiles.ageSexShares
  const input = await loadJson(file, signal)
  if (!isRecord(input) || input.unit !== '%' || input.denominator !== 'same_sex_population' || input.asOf !== '01-01' ||
    !isRecord(input.source) || !isText(input.source.name) || !isText(input.source.indicator) ||
    !Array.isArray(input.ageGroups) || !input.ageGroups.length || !input.ageGroups.every(isText) ||
    new Set(input.ageGroups).size !== input.ageGroups.length || !Array.isArray(input.observations)) {
    throw new Error(`${file}: неверный формат половозрастной структуры`)
  }

  const { ageGroups } = input
  const regionCodes = new Set(regions.map(region => region.region_code))
  const observations = new Map<number, Map<string, AgeSexShares>>()

  for (const record of input.observations) {
    if (!isRecord(record) || !isText(record.region_code) || !regionCodes.has(record.region_code) ||
      typeof record.year !== 'number' || !Number.isSafeInteger(record.year) ||
      !isShares(record.male, ageGroups.length) || !isShares(record.female, ageGroups.length)) {
      throw new Error(`${file}: неверное наблюдение половозрастной структуры`)
    }

    const { region_code, year, male, female } = record
    const byRegion = observations.get(year) ?? new Map<string, AgeSexShares>()
    if (byRegion.has(region_code)) throw new Error(`${file}: повтор наблюдения ${region_code}, ${year}`)
    byRegion.set(region_code, { male, female })
    observations.set(year, byRegion)
  }

  if (!observations.size) return null
  return {
    ageGroups,
    source: { name: input.source.name, indicator: input.source.indicator },
    observations,
    years: [...observations.keys()].sort((a, b) => b - a),
  }
}

export function useAgeSexShares(enabled: boolean, regions: Region[] | undefined): AgeSexState {
  const [state, setState] = useState<AgeSexState>({ status: 'loading' })
  const shouldLoad = enabled && state.status !== 'loaded'

  useEffect(() => {
    if (!shouldLoad || !regions) return

    const controller = new AbortController()
    setState({ status: 'loading' })
    void loadAgeSexShares(regions, controller.signal).then(data => {
      if (!controller.signal.aborted) setState(data ? { status: 'loaded', data } : { status: 'waiting' })
    }).catch(() => {
      if (!controller.signal.aborted) setState({ status: 'error' })
    })

    return () => controller.abort()
  }, [regions, shouldLoad])

  return state
}

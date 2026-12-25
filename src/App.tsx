import { useState } from 'react'
import { version } from '../package.json'
import { AgeSexPyramid } from './atlas/ageSex/AgeSexPyramid'
import { Comparison } from './atlas/comparison/Comparison'
import { AgeSexControls, AtlasControls, ModeSelector, type AtlasMode } from './atlas/controls/AtlasControls'
import { useAgeSexShares } from './atlas/data/ageSexShares'
import type { Region, RegionPair } from './atlas/data/atlasFiles'
import { statusLabels, useAtlasData } from './atlas/data/useAtlasData'
import { AtlasMap } from './atlas/map/AtlasMap'

function findPair(regions: Region[], codes: [string, string]): RegionPair | undefined {
  const first = regions.find(region => region.region_code === codes[0]) ?? regions[0]
  const second = regions.find(region => region.region_code === codes[1] && region !== first)
    ?? regions.find(region => region !== first)
  return first && second ? [first, second] : undefined
}

export default function App() {
  const [mode, setMode] = useState<AtlasMode>('overview')
  const [overviewId, setOverviewId] = useState('population')
  const [comparisonId, setComparisonId] = useState('')
  const [selectedYear, setSelectedYear] = useState<number>()
  const [mapRegionCode, setMapRegionCode] = useState<string>()
  const [regionCodes, setRegionCodes] = useState<[string, string]>(['45000000', '01000000'])
  const [ageSexRegionCode, setAgeSexRegionCode] = useState('45000000')
  const [selectedAgeSexYear, setSelectedAgeSexYear] = useState<number>()
  const state = useAtlasData()
  const data = state.status === 'loaded' ? state.data : undefined
  const statusMessage = state.status === 'loaded' ? undefined : statusLabels[state.status]
  const indicators = data?.indicators ?? []
  const regions = data?.regionOptions ?? []
  const showAgeSex = mode === 'age-sex'
  const ageSex = useAgeSexShares(showAgeSex, data?.regionOptions)
  const indicator = mode === 'overview'
    ? indicators.find(item => item.id === overviewId) ?? indicators[0]
    : indicators.find(item => item.id === comparisonId)
  const years = (indicator ? data?.indicatorYears.get(indicator.id) : data?.years) ?? []
  const year = selectedYear !== undefined && years.includes(selectedYear) ? selectedYear : years[0]
  const ageSexYears = ageSex.status === 'loaded' ? ageSex.data.years : []
  const ageSexYear = selectedAgeSexYear !== undefined && ageSexYears.includes(selectedAgeSexYear)
    ? selectedAgeSexYear : ageSexYears[0]
  const ageSexRegion = regions.find(region => region.region_code === ageSexRegionCode) ?? regions[0]
  const pair = findPair(regions, regionCodes)

  function chooseRegion(index: 0 | 1, code: string) {
    if (!pair || code === pair[1 - index].region_code) return
    setRegionCodes(index === 0 ? [code, pair[1].region_code] : [pair[0].region_code, code])
  }

  return (
    <>
      <a className="skip-link" href="#workspace">К атласу</a>
      <header className="site-header shell" data-mode={mode}>
        <div className="site-intro">
          <div className="project-context">
            <span className="atlas-mark" aria-hidden="true"><i /><i /><i /><i /></span>
            <span>Учебный проект по цифровой урбанистике</span>
          </div>
          <h1>Интерактивный атлас <br />регионов РФ</h1>
          <p>Демография и качество жизни в регионах России</p>
        </div>
        <ModeSelector mode={mode} onChange={setMode} />
      </header>
      <main className="atlas-workspace shell" id="workspace" tabIndex={-1} data-mode={mode}>
        {showAgeSex ? (
          <>
            <AgeSexControls regions={regions} region={ageSexRegion} years={ageSexYears} year={ageSexYear}
              onRegionChange={setAgeSexRegionCode} onYearChange={setSelectedAgeSexYear} />
            <AgeSexPyramid state={ageSex} region={ageSexRegion} year={ageSexYear} statusMessage={statusMessage} />
          </>
        ) : (
          <>
            <AtlasControls
              mode={mode} indicators={indicators} indicatorId={indicator?.id ?? ''} years={years} year={year} regions={regions} pair={pair}
              onIndicatorChange={mode === 'overview' ? setOverviewId : setComparisonId}
              onYearChange={setSelectedYear} onRegionChange={chooseRegion}
            />
            <div className="workspace-main">
              <AtlasMap data={data} indicator={indicator} mode={mode} year={year ?? data?.years[0]} pair={pair}
                statusMessage={statusMessage} selectedCode={mapRegionCode} setSelectedCode={setMapRegionCode} />
              {mode === 'comparison' && (
                <Comparison data={data} indicator={indicator} year={year} pair={pair} statusMessage={statusMessage} />
              )}
            </div>
          </>
        )}
      </main>
      <div className="atlas-band" aria-hidden="true" />
      <footer className="site-footer">
        <div className="footer-inner shell">
          <span className="source-icon" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" focusable="false">
              <rect x="3" y="4.5" width="18" height="15" rx="2" />
              <path d="M3 9.5h18M3 14.5h18M10 9.5v10" />
            </svg>
          </span>
          <dl className="footer-source">
            <dt>Источник данных</dt>
            <dd><a href="https://tochno.st/datasets/regions_collection">«Если быть точным»</a> / Росстат</dd>
          </dl>
          <p className="footer-version">Версия {version}</p>
        </div>
      </footer>
    </>
  )
}

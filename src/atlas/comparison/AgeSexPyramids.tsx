import type { AgeSexState } from '../data/ageSexShares'
import type { RegionPair } from '../data/atlasFiles'
import { formatValue } from '../data/formatValue'
import { statusLabels } from '../data/useAtlasData'
import './age-sex.css'

function ShareBar({ value, scale, sex }: { value: number | null; scale: number; sex: 'male' | 'female' }) {
  return (
    <td data-sex={sex}>
      <div className="age-sex-cell">
        <span className="age-sex-value" data-missing={value === null}>
          {value === null ? formatValue(value) : `${formatValue(value)}%`}
        </span>
        <span className="age-sex-track" aria-hidden="true">
          {value !== null && <span className="age-sex-bar" style={{ width: `${value / scale * 100}%` }} />}
        </span>
      </div>
    </td>
  )
}

export function AgeSexPyramids({ state, pair, year }: { state: AgeSexState; pair?: RegionPair; year?: number }) {
  if (state.status !== 'loaded') return <p className="comparison-message" role="status">{statusLabels[state.status]}</p>
  if (!pair || year === undefined) return <p className="comparison-message" role="status">Выберите два региона и год</p>

  const { ageGroups, observations, source } = state.data
  const byRegion = observations.get(year)
  let maxShare = 0
  for (const region of pair) {
    const shares = byRegion?.get(region.region_code)
    if (shares) maxShare = Math.max(maxShare, ...shares.male.map(value => value ?? 0), ...shares.female.map(value => value ?? 0))
  }
  const scale = Math.max(2, Math.ceil(maxShare / 2) * 2)

  return (
    <div className="age-sex-pyramids">
      <div className="age-sex-context">
        <span>На 1 января {year} года</span>
        <span>Доля от численности своего пола, %</span>
      </div>
      <div className="age-sex-grid">
        {pair.map((region, index) => {
          const shares = byRegion?.get(region.region_code)
          return (
            <figure className="age-sex-figure" key={region.region_code}>
              <figcaption className="age-sex-region">
                <i className="region-dot" data-region={index} aria-hidden="true" />
                <h3>{region.region_name}</h3>
              </figcaption>
              {shares ? (
                <table className="age-sex-table" aria-label={`Возрастные доли в процентах · ${region.region_name}`}>
                  <thead>
                    <tr>
                      <th scope="col" data-sex="male">Мужчины</th>
                      <th scope="col" className="age-sex-age">Возраст</th>
                      <th scope="col" data-sex="female">Женщины</th>
                    </tr>
                    <tr aria-hidden="true">
                      <td><div className="age-sex-axis" data-sex="male"><span>{scale}%</span><span>0</span></div></td>
                      <td />
                      <td><div className="age-sex-axis" data-sex="female"><span>0</span><span>{scale}%</span></div></td>
                    </tr>
                  </thead>
                  <tbody>
                    {[...ageGroups].reverse().map((age, reversedIndex) => {
                      const ageIndex = ageGroups.length - 1 - reversedIndex
                      return (
                        <tr key={age}>
                          <ShareBar value={shares.male[ageIndex]} scale={scale} sex="male" />
                          <th scope="row">{age}</th>
                          <ShareBar value={shares.female[ageIndex]} scale={scale} sex="female" />
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              ) : <p className="age-sex-empty">Нет данных</p>}
            </figure>
          )
        })}
      </div>
      <p className="age-sex-source" title={source.indicator}>Источник данных — {source.name}</p>
    </div>
  )
}

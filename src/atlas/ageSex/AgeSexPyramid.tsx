import type { AgeSexData, AgeSexState } from '../data/ageSexShares'
import type { Region } from '../data/atlasFiles'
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

function PyramidChart({ data, region, year }: { data: AgeSexData; region: Region; year: number }) {
  const { ageGroups, observations, source } = data
  const shares = observations.get(year)?.get(region.region_code)
  const maxShare = shares ? Math.max(...shares.male.map(value => value ?? 0), ...shares.female.map(value => value ?? 0)) : 0
  const scale = Math.max(2, Math.ceil(maxShare / 2) * 2)

  return (
    <div className="age-sex-content">
      <div className="age-sex-context">
        <span>На 1 января {year} года</span>
        <span>Доля от численности своего пола, %</span>
      </div>
      <figure className="age-sex-figure">
        <figcaption className="age-sex-region"><h3>{region.region_name}</h3></figcaption>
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
        ) : <p className="age-sex-empty" role="status">Нет данных</p>}
      </figure>
      <p className="age-sex-source" title={source.indicator}>Источник данных — {source.name}</p>
    </div>
  )
}

type AgeSexPyramidProps = {
  state: AgeSexState
  region?: Region
  year?: number
  statusMessage?: string
}

export function AgeSexPyramid({ state, region, year, statusMessage }: AgeSexPyramidProps) {
  return (
    <section className="age-sex-panel" aria-labelledby="age-sex-heading">
      <h2 id="age-sex-heading">Половозрастная структура</h2>
      {state.status === 'loaded' && region && year !== undefined ? (
        <PyramidChart data={state.data} region={region} year={year} />
      ) : (
        <p className="age-sex-status" role="status">
          {statusMessage ?? (state.status === 'loaded' ? 'Выберите регион и год' : statusLabels[state.status])}
        </p>
      )}
    </section>
  )
}

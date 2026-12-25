import { ageSexIndicatorName, type AgeSexState } from '../data/ageSexShares'
import type { AtlasData, Indicator, RegionPair } from '../data/atlasFiles'
import { formatValue } from '../data/formatValue'
import { AgeSexPyramids } from './AgeSexPyramids'
import { TrendChart } from './TrendChart'
import './comparison.css'

type ComparisonProps = {
  data?: AtlasData
  indicator?: Indicator
  pair?: RegionPair
  year?: number
  statusMessage?: string
  ageSex?: AgeSexState
}

export function Comparison({ data, indicator, pair, year, statusMessage, ageSex }: ComparisonProps) {
  return (
    <section className="comparison" aria-labelledby="comparison-heading">
      <div className="comparison-header">
        <h2 id="comparison-heading">{ageSex ? ageSexIndicatorName : 'Сравнение показателей'}</h2>
      </div>
      {ageSex ? <AgeSexPyramids state={ageSex} pair={pair} year={year} /> : data && pair && year !== undefined ? (
        indicator ? <TrendChart indicator={indicator} years={data.indicatorYears.get(indicator.id) ?? []}
          values={data.values.get(indicator.id)} pair={pair} year={year} />
          : <ComparisonTable data={data} pair={pair} year={year} />
      ) : <p className="comparison-message" role="status">{statusMessage ?? 'Выберите два региона'}</p>}
    </section>
  )
}

function ComparisonTable({ data, pair, year }: { data: AtlasData; pair: RegionPair; year: number }) {
  return (
    <table className="comparison-table">
      <caption className="visually-hidden">Сравнение показателей за {year} год</caption>
      <thead>
        <tr>
          <th scope="col">Показатель · {year}</th>
          {pair.map((region, index) => (
            <th key={region.region_code} scope="col">
              <span className="comparison-region"><i className="region-dot" data-region={index} aria-hidden="true" />{region.region_name}</span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.indicators.map(indicator => {
          const values = data.values.get(indicator.id)?.get(year)
          return (
            <tr key={indicator.id}>
              <th scope="row">{indicator.name}<span className="comparison-unit">{indicator.unit}</span></th>
              {pair.map(region => {
                const value = values?.get(region.region_code)
                return <td key={region.region_code} className={value == null ? 'comparison-missing' : undefined}>{formatValue(value)}</td>
              })}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

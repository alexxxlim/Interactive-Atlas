import { useEffect, useId, useRef, useState } from 'react'
import type { Indicator, RegionPair, RegionValues } from '../data/atlasFiles'
import { formatValue } from '../data/formatValue'

type TrendChartProps = {
  indicator: Indicator
  pair: RegionPair
  values?: ReadonlyMap<number, RegionValues>
  years: number[]
  year: number
}

type Point = { year: number; value: number }

function yScale(points: Point[]) {
  const values = points.map(point => point.value)
  const min = Math.min(...values)
  const max = Math.max(...values)
  const spread = max - min || Math.max(0.1, Math.abs(min) * 0.1)
  const step = 10 ** Math.floor(Math.log10(spread / 4))
  const interval = ([1, 2, 2.5, 5, 10].find(factor => factor * step >= spread / 4) ?? 10) * step
  const padding = min === max ? spread / 2 : 0
  const lower = Math.floor((min - padding) / interval) * interval
  const upper = Math.ceil((max + padding) / interval) * interval
  const ticks = Array.from({ length: Math.round((upper - lower) / interval) + 1 }, (_, index) => lower + interval * index)
  return { lower, upper, ticks }
}

function pathFor(points: Point[], x: (year: number) => number, y: (value: number) => number) {
  return points.map((point, index) => {
    const command = points[index - 1]?.year === point.year - 1 ? 'L' : 'M'
    return `${command}${x(point.year)} ${y(point.value)}`
  }).join(' ')
}

export function TrendChart({ indicator, pair, values, years, year }: TrendChartProps) {
  const titleId = useId()
  const plotRef = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(640)
  const chronological = [...years].reverse()
  const lines = pair.map(region => chronological.flatMap(observationYear => {
    const value = values?.get(observationYear)?.get(region.region_code)
    return value == null ? [] : [{ year: observationYear, value }]
  }))
  const points = lines.flat()
  const hasPoints = points.length > 0

  useEffect(() => {
    const plot = plotRef.current
    if (!plot) return
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)))
    observer.observe(plot)
    return () => observer.disconnect()
  }, [hasPoints])

  const height = width < 500 ? 238 : 280
  const plotLeft = 64
  const plotRight = Math.max(plotLeft + 1, width - 18)
  const plotTop = 13
  const plotBottom = height - 31
  const firstYear = chronological[0] ?? year
  const lastYear = chronological.at(-1) ?? year
  const axis = hasPoints ? yScale(points) : undefined
  const maxLabels = Math.max(2, Math.floor((plotRight - plotLeft) / 55))
  const labelStep = Math.max(1, Math.ceil((chronological.length - 1) / (maxLabels - 1)))
  const x = (tick: number) => firstYear === lastYear ? (plotLeft + plotRight) / 2
    : plotLeft + (tick - firstYear) / (lastYear - firstYear) * (plotRight - plotLeft)
  const y = (value: number) => axis ? plotBottom - (value - axis.lower) / (axis.upper - axis.lower) * (plotBottom - plotTop) : plotBottom

  return (
    <div className="trend-chart">
      <div className="trend-heading">
        <h3 id={titleId}>{indicator.name}</h3>
        <span className="comparison-unit">{indicator.unit}</span>
      </div>
      <div className="trend-year">{year} год</div>
      <dl className="trend-values" aria-label={`Значения за ${year} год`}>
        {pair.map((region, index) => {
          const value = values?.get(year)?.get(region.region_code)
          return (
            <div key={region.region_code}>
              <dt className="comparison-region"><i className="region-dot" data-region={index} aria-hidden="true" />{region.region_name}</dt>
              <dd>{formatValue(value)}{value != null && <span className="comparison-unit"> {indicator.unit}</span>}</dd>
            </div>
          )
        })}
      </dl>
      {axis ? (
        <div ref={plotRef} className="trend-plot">
          <svg width="100%" height={height} viewBox={`0 0 ${Math.max(1, width)} ${height}`} role="img" aria-labelledby={titleId}>
            <desc>Динамика показателя за {firstYear}–{lastYear} годы для двух регионов на общей шкале.</desc>
            {axis.ticks.map((tick, index) => (
              <g key={index}>
                <line className="trend-grid" x1={plotLeft} x2={plotRight} y1={y(tick)} y2={y(tick)} />
                <text className="trend-tick" x={plotLeft - 7} y={y(tick) + 4} textAnchor="end">{formatValue(Math.abs(tick) < 1e-10 ? 0 : tick)}</text>
              </g>
            ))}
            {chronological.map((tick, index) => {
              const isLast = index === chronological.length - 1
              if (!isLast && (index % labelStep !== 0 || (index !== 0 && chronological.length - 1 - index < labelStep))) return null
              return <text key={tick} className="trend-tick" x={x(tick)} y={height - 7} textAnchor="middle">{tick}</text>
            })}
            <line className="trend-selected-year" x1={x(year)} x2={x(year)} y1={plotTop} y2={plotBottom} />
            {lines.map((line, index) => (
              <g key={pair[index].region_code} className="trend-series" data-region={index}>
                <path d={pathFor(line, x, y)} />
                {line.map(point => (
                  <circle key={point.year} cx={x(point.year)} cy={y(point.value)} r={point.year === year ? 4.5 : 2.6}>
                    <title>{`${pair[index].region_name}, ${point.year} · ${formatValue(point.value)} ${indicator.unit}`}</title>
                  </circle>
                ))}
              </g>
            ))}
          </svg>
        </div>
      ) : <p className="comparison-missing">Нет данных</p>}
    </div>
  )
}
